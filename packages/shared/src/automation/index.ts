import { z } from 'zod';
import { ISSUE_PRIORITIES, LIMITS, WORKFLOW_STATE_TYPES } from '../domain/constants';
import { isUuid } from '../utils/identifiers';

/**
 * Automation rule representation.
 *
 *   WHEN <trigger event> [AND conditions…] THEN <actions…>
 *
 * Examples (see docs/automations.md):
 *   WHEN issue status becomes Done            → trigger issue.updated, condition stateType changed_to "completed"
 *   WHEN issue priority becomes Urgent        → trigger issue.updated, condition priority changed_to 1
 *   WHEN issue created with label X           → trigger issue.created, condition labelIds contains X
 *
 * Evaluation is pure (this file) and shared by the server engine, the dry-run endpoint and the
 * web rule editor. Execution, idempotency, budgets and recursion limits live in the server's
 * automation engine (apps/server/src/modules/automations).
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

/** Operators that take no value (a value, if sent, is ignored). */
export const VALUELESS_OPS: ReadonlySet<ConditionOp> = new Set([
  'changed',
  'is_empty',
  'is_not_empty',
]);
/** Operators that compare against the previous snapshot: only meaningful for `issue.updated`. */
export const TRANSITION_OPS: ReadonlySet<ConditionOp> = new Set([
  'changed',
  'changed_to',
  'changed_from',
]);

const SCALAR_OPS = ['eq', 'neq', 'in', 'not_in', 'changed', 'changed_to', 'changed_from'] as const;
const NULLABLE_OPS = [...SCALAR_OPS, 'is_empty', 'is_not_empty'] as const;

/**
 * Operators allowed per field (the rule editor builds its operator menus from this table).
 * `labelIds` is a set: membership operators only; `title` is free text.
 */
export const CONDITION_OPS_BY_FIELD: Readonly<Record<ConditionField, readonly ConditionOp[]>> = {
  stateId: SCALAR_OPS,
  stateType: SCALAR_OPS,
  priority: SCALAR_OPS,
  assigneeId: NULLABLE_OPS,
  labelIds: [
    'contains',
    'not_contains',
    'changed',
    'changed_to',
    'changed_from',
    'is_empty',
    'is_not_empty',
  ],
  projectId: NULLABLE_OPS,
  teamId: SCALAR_OPS,
  estimate: NULLABLE_OPS,
  title: ['eq', 'neq', 'contains', 'not_contains', 'changed', 'is_empty', 'is_not_empty'],
};

/** Fields holding ids of other entities (validated against the organization by the server). */
export const ID_FIELDS: ReadonlySet<ConditionField> = new Set([
  'stateId',
  'assigneeId',
  'labelIds',
  'projectId',
  'teamId',
]);
const NULLABLE_FIELDS: ReadonlySet<ConditionField> = new Set([
  'assigneeId',
  'projectId',
  'estimate',
]);

const scalar = z.union([
  z.string().max(LIMITS.titleMax),
  z.number().finite(),
  z.boolean(),
  z.null(),
]);
type Scalar = z.infer<typeof scalar>;

/** Why a single comparison value does not fit the field (null when it does). */
function valueProblem(field: ConditionField, value: Scalar): string | null {
  if (value === null) return NULLABLE_FIELDS.has(field) ? null : `${field} cannot be empty`;
  switch (field) {
    case 'stateId':
    case 'assigneeId':
    case 'labelIds':
    case 'projectId':
    case 'teamId':
      return typeof value === 'string' && isUuid(value) ? null : 'Expected an id';
    case 'stateType':
      return typeof value === 'string' &&
        (WORKFLOW_STATE_TYPES as readonly string[]).includes(value)
        ? null
        : 'Unknown workflow state type';
    case 'priority':
      return typeof value === 'number' && (ISSUE_PRIORITIES as readonly number[]).includes(value)
        ? null
        : 'Unknown priority';
    case 'estimate':
      return typeof value === 'number' && value >= 0 ? null : 'Expected a non-negative number';
    case 'title':
      return typeof value === 'string' ? null : 'Expected text';
  }
}

export const conditionSchema = z
  .object({
    field: z.enum(CONDITION_FIELDS),
    op: z.enum(CONDITION_OPS),
    value: z.union([scalar, z.array(scalar).min(1).max(50)]).optional(),
  })
  .strict()
  .superRefine((c, ctx) => {
    if (!CONDITION_OPS_BY_FIELD[c.field].includes(c.op)) {
      ctx.addIssue({
        code: 'custom',
        message: `Operator ${c.op} is not available for ${c.field}`,
        path: ['op'],
      });
      return;
    }
    if (VALUELESS_OPS.has(c.op)) return;
    if (c.value === undefined) {
      ctx.addIssue({
        code: 'custom',
        message: `Operator ${c.op} requires a value`,
        path: ['value'],
      });
      return;
    }
    const isList = c.op === 'in' || c.op === 'not_in';
    if (isList !== Array.isArray(c.value)) {
      ctx.addIssue({
        code: 'custom',
        message: isList
          ? `Operator ${c.op} requires an array value`
          : `Operator ${c.op} requires a single value`,
        path: ['value'],
      });
      return;
    }
    const values = Array.isArray(c.value) ? c.value : [c.value];
    values.forEach((v, i) => {
      const problem = valueProblem(c.field, v);
      if (problem)
        ctx.addIssue({
          code: 'custom',
          message: problem,
          path: Array.isArray(c.value) ? ['value', i] : ['value'],
        });
    });
  })
  .transform((c): { field: ConditionField; op: ConditionOp; value?: Scalar | Scalar[] } =>
    VALUELESS_OPS.has(c.op) ? { field: c.field, op: c.op } : c,
  );
export type Condition = z.output<typeof conditionSchema>;

const uuid = z.uuid();

/** Maximum actions per rule (each one is a separate, ordered step of a single transaction). */
export const MAX_ACTIONS_PER_RULE = 10;
export const MAX_CONDITIONS_PER_RULE = 20;
export const AUTOMATION_MESSAGE_MAX = 500;
export const AUTOMATION_COMMENT_MAX = 2000;

export const automationActionSchema = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('notify_watchers'),
      message: z.string().trim().max(AUTOMATION_MESSAGE_MAX).optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal('notify_users'),
      userIds: z
        .array(uuid)
        .min(1)
        .max(50)
        .transform((ids) => [...new Set(ids)]),
      message: z.string().trim().max(AUTOMATION_MESSAGE_MAX).optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal('assign'),
      /** A user id, the issue team's lead, the issue's creator, or null to unassign. */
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
  z
    .object({
      type: z.literal('add_comment'),
      body: z.string().trim().min(1).max(AUTOMATION_COMMENT_MAX),
    })
    .strict(),
]);
export type AutomationAction = z.output<typeof automationActionSchema>;
export type AutomationActionType = AutomationAction['type'];
export const AUTOMATION_ACTION_TYPES = [
  'notify_watchers',
  'notify_users',
  'assign',
  'set_priority',
  'set_state',
  'add_label',
  'remove_label',
  'move_to_project',
  'add_comment',
] as const satisfies readonly AutomationActionType[];

export const automationRuleSchema = z
  .object({
    trigger: z.enum(AUTOMATION_TRIGGERS),
    match: z.enum(['all', 'any']).default('all'),
    conditions: z.array(conditionSchema).max(MAX_CONDITIONS_PER_RULE).default([]),
    actions: z.array(automationActionSchema).min(1).max(MAX_ACTIONS_PER_RULE),
  })
  .strict()
  .superRefine((rule, ctx) => {
    // Transition operators compare with the previous snapshot, which only updates have.
    // `changed_to` on issue.created means "created with" and is allowed there.
    rule.conditions.forEach((c, i) => {
      const allowed =
        rule.trigger === 'issue.updated' ||
        (rule.trigger === 'issue.created' && c.op === 'changed_to') ||
        !TRANSITION_OPS.has(c.op);
      if (!allowed)
        ctx.addIssue({
          code: 'custom',
          message: `Operator ${c.op} never matches a ${rule.trigger} event`,
          path: ['conditions', i, 'op'],
        });
    });
  });
export type AutomationRule = z.output<typeof automationRuleSchema>;
export type AutomationRuleInput = z.input<typeof automationRuleSchema>;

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
  /** Snapshot before the change (absent for creations and comments). */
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
      // Without a previous snapshot only a creation counts ("created with"), never a comment.
      if (event.before == null) return event.type === 'issue.created' && includesOrEquals(after, v);
      if (Array.isArray(after)) {
        // For sets: the value was added in this change.
        return includesValue(after, v) && !includesValue(before as Value, v);
      }
      return valueEquals(after, v) && !valueEquals(before as Value, v);
    case 'changed_from':
      if (event.before == null) return false;
      if (Array.isArray(before)) return includesValue(before, v) && !includesValue(after, v);
      return valueEquals(before as Value, v) && !valueEquals(after, v);
  }
}

function includesOrEquals(after: Value, v: unknown): boolean {
  return Array.isArray(after) ? includesValue(after, v) : valueEquals(after, v);
}

/** Does the rule fire for this event? */
export function ruleMatches(
  rule: Pick<AutomationRule, 'trigger' | 'match' | 'conditions'>,
  event: AutomationEvent,
): boolean {
  return explainRule(rule, event).matches;
}

export interface ConditionResult {
  index: number;
  condition: Condition;
  result: boolean;
  /** The observed value after the event. */
  actual: unknown;
  /** The observed value before the event (undefined when there is no previous snapshot). */
  previous?: unknown;
}

/** Per-condition evaluation (dry runs and run history explain why a rule did or did not fire). */
export function explainRule(
  rule: Pick<AutomationRule, 'trigger' | 'match' | 'conditions'>,
  event: AutomationEvent,
): { matches: boolean; triggerMatches: boolean; conditions: ConditionResult[] } {
  const triggerMatches = rule.trigger === event.type;
  const conditions = rule.conditions.map((condition, index) => ({
    index,
    condition,
    result: evaluateCondition(condition, event),
    actual: event.after[condition.field],
    ...(event.before ? { previous: event.before[condition.field] } : {}),
  }));
  const results = conditions.map((c) => c.result);
  const conditionsMatch =
    results.length === 0 || (rule.match === 'any' ? results.some(Boolean) : results.every(Boolean));
  return { matches: triggerMatches && conditionsMatch, triggerMatches, conditions };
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
 * already ran earlier in the same chain (A → B → A cycles, and A re-triggering itself).
 */
export function checkRecursion(
  automationId: string,
  causation: Causation | null | undefined,
): RecursionVerdict {
  if (!causation) return { run: true };
  if (causation.automationIds.includes(automationId)) return { run: false, reason: 'cycle' };
  if (causation.depth >= MAX_AUTOMATION_DEPTH) return { run: false, reason: 'max_depth' };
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
