import { z } from 'zod';
import { ISSUE_PRIORITIES, LIMITS, WORKFLOW_STATE_TYPES } from '../domain/constants';

/**
 * Automation rule representation.
 *
 *   WHEN <trigger event> [AND conditions…] THEN <actions…>
 *
 * Examples (see docs/user-guide.md#automations):
 *   WHEN issue status becomes Done            → trigger issue.updated, condition stateType changed_to "completed"
 *   WHEN issue priority becomes Urgent        → trigger issue.updated, condition priority changed_to 1
 *   WHEN issue created with label X           → trigger issue.created, condition labelIds contains X
 *
 * Evaluation is pure (this file). Execution, idempotency and recursion limits live in the
 * server's automation engine.
 */

export const AUTOMATION_TRIGGERS = ['issue.created', 'issue.updated', 'comment.created'] as const;
export type AutomationTrigger = (typeof AUTOMATION_TRIGGERS)[number];

export const CONDITION_FIELDS = [
  'stateId',
  'stateType',
  'priority',
  'assigneeId',
  'labelIds',
  'projectId',
  'teamId',
  'estimate',
  'title',
] as const;
export type ConditionField = (typeof CONDITION_FIELDS)[number];

export const CONDITION_OPS = [
  'eq',
  'neq',
  'in',
  'not_in',
  'contains',
  'not_contains',
  'changed',
  'changed_to',
  'changed_from',
  'is_empty',
  'is_not_empty',
] as const;
export type ConditionOp = (typeof CONDITION_OPS)[number];

const scalar = z.union([
  z.string().max(LIMITS.titleMax),
  z.number().finite(),
  z.boolean(),
  z.null(),
]);

export const conditionSchema = z
  .object({
    field: z.enum(CONDITION_FIELDS),
    op: z.enum(CONDITION_OPS),
    value: z.union([scalar, z.array(scalar).max(50)]).optional(),
  })
  .strict()
  .superRefine((c, ctx) => {
    const needsValue = !['changed', 'is_empty', 'is_not_empty'].includes(c.op);
    if (needsValue && c.value === undefined) {
      ctx.addIssue({
        code: 'custom',
        message: `Operator ${c.op} requires a value`,
        path: ['value'],
      });
    }
    if ((c.op === 'in' || c.op === 'not_in') && !Array.isArray(c.value)) {
      ctx.addIssue({
        code: 'custom',
        message: `Operator ${c.op} requires an array value`,
        path: ['value'],
      });
    }
    if (
      c.field === 'stateType' &&
      typeof c.value === 'string' &&
      !(WORKFLOW_STATE_TYPES as readonly string[]).includes(c.value)
    ) {
      ctx.addIssue({ code: 'custom', message: 'Unknown workflow state type', path: ['value'] });
    }
    if (
      c.field === 'priority' &&
      typeof c.value === 'number' &&
      !(ISSUE_PRIORITIES as readonly number[]).includes(c.value)
    ) {
      ctx.addIssue({ code: 'custom', message: 'Unknown priority', path: ['value'] });
    }
  });
export type Condition = z.infer<typeof conditionSchema>;

const uuid = z.uuid();

export const automationActionSchema = z.discriminatedUnion('type', [
  z
    .object({ type: z.literal('notify_watchers'), message: z.string().max(500).optional() })
    .strict(),
  z
    .object({
      type: z.literal('notify_users'),
      userIds: z.array(uuid).min(1).max(50),
      message: z.string().max(500).optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal('assign'),
      assignee: z.union([uuid, z.literal('team_lead'), z.literal('creator'), z.null()]),
    })
    .strict(),
  z
    .object({
      type: z.literal('set_priority'),
      priority: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
    })
    .strict(),
  z.object({ type: z.literal('set_state'), stateId: uuid }).strict(),
  z.object({ type: z.literal('add_label'), labelId: uuid }).strict(),
  z.object({ type: z.literal('remove_label'), labelId: uuid }).strict(),
  z.object({ type: z.literal('move_to_project'), projectId: z.union([uuid, z.null()]) }).strict(),
  z.object({ type: z.literal('add_comment'), body: z.string().min(1).max(2000) }).strict(),
]);
export type AutomationAction = z.infer<typeof automationActionSchema>;

export const automationRuleSchema = z
  .object({
    trigger: z.enum(AUTOMATION_TRIGGERS),
    match: z.enum(['all', 'any']).default('all'),
    conditions: z.array(conditionSchema).max(20).default([]),
    actions: z.array(automationActionSchema).min(1).max(10),
  })
  .strict();
export type AutomationRule = z.infer<typeof automationRuleSchema>;

/** The view of an issue that conditions can observe. */
export interface IssueSnapshot {
  stateId: string | null;
  stateType: string | null;
  priority: number;
  assigneeId: string | null;
  labelIds: readonly string[];
  projectId: string | null;
  teamId: string;
  estimate: number | null;
  title: string;
}

export interface AutomationEvent {
  type: AutomationTrigger;
  /** Snapshot before the change (absent for creations). */
  before?: IssueSnapshot | null;
  after: IssueSnapshot;
}

type Value = IssueSnapshot[ConditionField];

const isEmpty = (v: Value): boolean =>
  v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0);

function valueEquals(a: Value, b: unknown): boolean {
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false;
    const sa = [...a].sort();
    const sb = [...(b as unknown[])].map(String).sort();
    return sa.every((x, i) => x === sb[i]);
  }
  return a === b;
}

function includesValue(container: Value, needle: unknown): boolean {
  if (Array.isArray(container)) return container.includes(needle as string);
  if (typeof container === 'string' && typeof needle === 'string') {
    return container.toLocaleLowerCase().includes(needle.toLocaleLowerCase());
  }
  return false;
}

export function evaluateCondition(condition: Condition, event: AutomationEvent): boolean {
  const after = event.after[condition.field];
  const before = event.before ? event.before[condition.field] : undefined;
  const v = condition.value;
  switch (condition.op) {
    case 'eq':
      return valueEquals(after, v);
    case 'neq':
      return !valueEquals(after, v);
    case 'in':
      return Array.isArray(v) && v.some((x) => valueEquals(after, x));
    case 'not_in':
      return Array.isArray(v) && !v.some((x) => valueEquals(after, x));
    case 'contains':
      return includesValue(after, v);
    case 'not_contains':
      return !includesValue(after, v);
    case 'is_empty':
      return isEmpty(after);
    case 'is_not_empty':
      return !isEmpty(after);
    case 'changed':
      // A creation is not a change; only updates with a different value count.
      return event.before != null && !valueEquals(after, before);
    case 'changed_to':
      if (Array.isArray(after)) {
        // For sets: the value was added in this change (or present on creation).
        const wasPresent = event.before != null && includesValue(before as Value, v);
        return includesValue(after, v) && !wasPresent;
      }
      return (
        valueEquals(after, v) &&
        (event.before == null ? event.type === 'issue.created' : !valueEquals(before as Value, v))
      );
    case 'changed_from':
      if (event.before == null) return false;
      if (Array.isArray(before)) return includesValue(before, v) && !includesValue(after, v);
      return valueEquals(before as Value, v) && !valueEquals(after, v);
  }
}

/** Does the rule fire for this event? */
export function ruleMatches(
  rule: Pick<AutomationRule, 'trigger' | 'match' | 'conditions'>,
  event: AutomationEvent,
): boolean {
  if (rule.trigger !== event.type) return false;
  if (rule.conditions.length === 0) return true;
  return rule.match === 'any'
    ? rule.conditions.some((c) => evaluateCondition(c, event))
    : rule.conditions.every((c) => evaluateCondition(c, event));
}

/** Maximum causal chain length: an automation-caused event at this depth will not trigger further rules. */
export const MAX_AUTOMATION_DEPTH = 3;

export interface Causation {
  depth: number;
  /** Automations already executed in this causal chain. */
  automationIds: readonly string[];
}

export type RecursionVerdict = { run: true } | { run: false; reason: 'max_depth' | 'cycle' };

/**
 * Recursion guard: refuse to run when the causal chain is too deep or when this automation
 * already ran earlier in the same chain (A → B → A cycles).
 */
export function checkRecursion(
  automationId: string,
  causation: Causation | null | undefined,
): RecursionVerdict {
  if (!causation) return { run: true };
  if (causation.depth >= MAX_AUTOMATION_DEPTH) return { run: false, reason: 'max_depth' };
  if (causation.automationIds.includes(automationId)) return { run: false, reason: 'cycle' };
  return { run: true };
}

export function childCausation(
  automationId: string,
  parent: Causation | null | undefined,
): Causation {
  return {
    depth: (parent?.depth ?? 0) + 1,
    automationIds: [...(parent?.automationIds ?? []), automationId],
  };
}
