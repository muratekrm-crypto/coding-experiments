import { z } from 'zod';
import { LIMITS, WORKFLOW_STATE_TYPES, type WorkflowStateType } from '../constants.js';

/*
 * Automation rules: WHEN <trigger> [IF <conditions>] THEN <actions>.
 *
 * Rules are stored as JSON validated by these schemas. Matching is pure (this file);
 * execution happens in the worker (`packages/core/src/automation/engine.ts`), which
 * performs actions as the AUTOMATION actor and records an AutomationRun per
 * (rule, event) — the unique constraint on that pair makes execution idempotent under
 * duplicate queue delivery.
 *
 * Loop prevention: every event produced by an automation carries the causation chain
 * (rule ids) and depth. A rule never runs twice in one chain and chains stop at
 * MAX_AUTOMATION_DEPTH, so "A sets priority -> B changes state -> A ..." terminates.
 */

export const MAX_AUTOMATION_DEPTH = 3;

const uuid = z.uuid();

export const automationTriggerSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('issue.created') }),
  z.strictObject({
    type: z.literal('issue.status_changed'),
    toStateType: z.enum(WORKFLOW_STATE_TYPES).optional(),
    toStateId: uuid.optional(),
    fromStateType: z.enum(WORKFLOW_STATE_TYPES).optional(),
  }),
  z.strictObject({
    type: z.literal('issue.priority_changed'),
    toPriority: z.int().min(0).max(4).optional(),
  }),
  z.strictObject({ type: z.literal('issue.label_added'), labelId: uuid }),
  z.strictObject({ type: z.literal('issue.assignee_changed') }),
  z.strictObject({ type: z.literal('comment.created') }),
]);
export type AutomationTrigger = z.infer<typeof automationTriggerSchema>;

export const CONDITION_FIELDS = [
  'priority',
  'stateType',
  'stateId',
  'teamId',
  'projectId',
  'assigneeId',
  'labelIds',
  'estimate',
  'title',
] as const;
export type ConditionField = (typeof CONDITION_FIELDS)[number];

const conditionValue = z.union([
  z.string().max(500),
  z.number(),
  z.null(),
  z.array(z.union([z.string().max(500), z.number()])).max(100),
]);

export const automationConditionSchema = z.strictObject({
  field: z.enum(CONDITION_FIELDS),
  op: z.enum([
    'eq',
    'neq',
    'in',
    'not_in',
    'contains',
    'not_contains',
    'is_empty',
    'is_not_empty',
    'gt',
    'lt',
  ]),
  value: conditionValue.optional(),
});
export type AutomationCondition = z.infer<typeof automationConditionSchema>;

export const automationActionSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('notify_watchers'), message: z.string().max(500).optional() }),
  z.strictObject({
    type: z.literal('notify_users'),
    userIds: z.array(uuid).min(1).max(50),
    message: z.string().max(500).optional(),
  }),
  z.strictObject({
    type: z.literal('assign'),
    target: z.enum(['TEAM_LEAD', 'CREATOR', 'USER', 'UNASSIGN']),
    userId: uuid.optional(),
  }),
  z.strictObject({ type: z.literal('set_priority'), priority: z.int().min(0).max(4) }),
  z.strictObject({ type: z.literal('set_state'), stateId: uuid }),
  z.strictObject({ type: z.literal('move_to_project'), projectId: uuid.nullable() }),
  z.strictObject({ type: z.literal('add_label'), labelId: uuid }),
  z.strictObject({ type: z.literal('remove_label'), labelId: uuid }),
  z.strictObject({ type: z.literal('add_comment'), body: z.string().min(1).max(2000) }),
]);
export type AutomationAction = z.infer<typeof automationActionSchema>;

export const automationRuleDefinitionSchema = z
  .strictObject({
    trigger: automationTriggerSchema,
    conditions: z.array(automationConditionSchema).max(LIMITS.automationConditionsMax).default([]),
    actions: z.array(automationActionSchema).min(1).max(LIMITS.automationActionsMax),
  })
  .superRefine((def, ctx) => {
    def.actions.forEach((a, i) => {
      if (a.type === 'assign' && a.target === 'USER' && !a.userId) {
        ctx.addIssue({
          code: 'custom',
          path: ['actions', i, 'userId'],
          message: 'userId is required when target is USER',
        });
      }
    });
  });
export type AutomationRuleDefinition = z.infer<typeof automationRuleDefinitionSchema>;

/** The issue fields automations can observe. */
export interface IssueSnapshot {
  id: string;
  teamId: string;
  projectId: string | null;
  stateId: string;
  stateType: WorkflowStateType;
  priority: number;
  assigneeId: string | null;
  creatorId: string | null;
  labelIds: readonly string[];
  estimate: number | null;
  title: string;
}

export type AutomationEvent =
  | { type: 'issue.created'; issue: IssueSnapshot }
  | {
      type: 'issue.updated';
      issue: IssueSnapshot;
      previous: Partial<IssueSnapshot>;
      labelsAdded?: readonly string[];
    }
  | { type: 'comment.created'; issue: IssueSnapshot; commentAuthorId: string | null };

export function matchesTrigger(trigger: AutomationTrigger, event: AutomationEvent): boolean {
  switch (trigger.type) {
    case 'issue.created':
      return event.type === 'issue.created';
    case 'comment.created':
      return event.type === 'comment.created';
    case 'issue.status_changed': {
      if (event.type !== 'issue.updated') return false;
      const prevStateId = event.previous.stateId;
      if (prevStateId === undefined || prevStateId === event.issue.stateId) return false;
      if (trigger.toStateId && trigger.toStateId !== event.issue.stateId) return false;
      if (trigger.toStateType && trigger.toStateType !== event.issue.stateType) return false;
      if (trigger.fromStateType && trigger.fromStateType !== event.previous.stateType) return false;
      return true;
    }
    case 'issue.priority_changed': {
      if (event.type !== 'issue.updated') return false;
      const prev = event.previous.priority;
      if (prev === undefined || prev === event.issue.priority) return false;
      return trigger.toPriority === undefined || trigger.toPriority === event.issue.priority;
    }
    case 'issue.label_added':
      if (event.type === 'issue.created') return event.issue.labelIds.includes(trigger.labelId);
      if (event.type === 'issue.updated')
        return (event.labelsAdded ?? []).includes(trigger.labelId);
      return false;
    case 'issue.assignee_changed':
      return (
        event.type === 'issue.updated' &&
        event.previous.assigneeId !== undefined &&
        event.previous.assigneeId !== event.issue.assigneeId
      );
  }
}

function fieldValue(issue: IssueSnapshot, field: ConditionField): unknown {
  return issue[field];
}

function isEmpty(v: unknown): boolean {
  return v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0);
}

export function matchesCondition(c: AutomationCondition, issue: IssueSnapshot): boolean {
  const actual = fieldValue(issue, c.field);
  const expected = c.value;
  switch (c.op) {
    case 'is_empty':
      return isEmpty(actual);
    case 'is_not_empty':
      return !isEmpty(actual);
    case 'eq':
      return Array.isArray(actual) ? false : actual === expected;
    case 'neq':
      return Array.isArray(actual) ? true : actual !== expected;
    case 'in':
      return (
        Array.isArray(expected) &&
        !Array.isArray(actual) &&
        (expected as unknown[]).includes(actual)
      );
    case 'not_in':
      return Array.isArray(expected) && !(expected as unknown[]).includes(actual);
    case 'contains':
      if (Array.isArray(actual)) return (actual as unknown[]).includes(expected);
      return (
        typeof actual === 'string' &&
        typeof expected === 'string' &&
        actual.toLowerCase().includes(expected.toLowerCase())
      );
    case 'not_contains':
      if (Array.isArray(actual)) return !(actual as unknown[]).includes(expected);
      return !(
        typeof actual === 'string' &&
        typeof expected === 'string' &&
        actual.toLowerCase().includes(expected.toLowerCase())
      );
    case 'gt':
      return typeof actual === 'number' && typeof expected === 'number' && actual > expected;
    case 'lt':
      return typeof actual === 'number' && typeof expected === 'number' && actual < expected;
  }
}

export function matchesConditions(
  conditions: readonly AutomationCondition[],
  issue: IssueSnapshot,
): boolean {
  return conditions.every((c) => matchesCondition(c, issue));
}

/** Causation context carried by events emitted from automation actions. */
export interface AutomationCausation {
  depth: number;
  ruleChain: readonly string[];
}

export const ROOT_CAUSATION: AutomationCausation = { depth: 0, ruleChain: [] };

export type ExecutionGate =
  { run: true; next: AutomationCausation } | { run: false; reason: 'MAX_DEPTH' | 'CYCLE' };

/** Decides whether `ruleId` may run for an event with the given causation. */
export function automationGate(
  ruleId: string,
  causation: AutomationCausation,
  maxDepth: number = MAX_AUTOMATION_DEPTH,
): ExecutionGate {
  if (causation.ruleChain.includes(ruleId)) return { run: false, reason: 'CYCLE' };
  if (causation.depth >= maxDepth) return { run: false, reason: 'MAX_DEPTH' };
  return {
    run: true,
    next: { depth: causation.depth + 1, ruleChain: [...causation.ruleChain, ruleId] },
  };
}

export function parseCausation(value: unknown): AutomationCausation {
  const parsed = z
    .object({ depth: z.int().min(0).max(100), ruleChain: z.array(z.string().max(64)).max(100) })
    .safeParse(value);
  return parsed.success ? parsed.data : ROOT_CAUSATION;
}
