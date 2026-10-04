/**
 * API contracts for the automations module (request/response zod schemas + inferred types).
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 *
 * An automation is a rule "WHEN <trigger> [IF conditions] THEN <actions>" (format and pure
 * evaluation in `@nexus/shared/automation`, guide in docs/automations.md). Rules are org-wide
 * (`teamId: null`, managed by owners/admins) or scoped to one team's issues (also managed by the
 * team's leads). Besides this schema validation, the server checks every id a rule references
 * (states, labels, projects, users, teams) against the organization and the rule's team scope
 * and answers 400 with field paths such as `body.rule.actions.0.stateId`.
 */
import { z } from 'zod';
import {
  AUTOMATION_ACTION_TYPES,
  AUTOMATION_TRIGGERS,
  automationRuleSchema,
  CONDITION_FIELDS,
  CONDITION_OPS,
} from '../automation';
import { ISSUE_PRIORITIES, LIMITS } from '../domain/constants';
import {
  csv,
  isoDateTime,
  lineText,
  multilineText,
  nameSchema,
  paginationQuery,
  queryBoolean,
  userSummarySchema,
  uuidSchema,
} from './common';
import { issueRefSchema } from './issues';

export { automationRuleSchema };

export const AUTOMATION_DESCRIPTION_MAX = 1000;
export const AUTOMATION_RUN_STATUSES = ['succeeded', 'failed', 'skipped'] as const;
export type AutomationRunStatus = (typeof AUTOMATION_RUN_STATUSES)[number];

/**
 * Machine-readable reasons on runs:
 *  - skipped: `cycle` (the automation already ran in this causal chain, incl. re-triggering
 *    itself), `max_depth` (chain of automation-caused events too long), `rate_limited`
 *    (per-automation execution budget exhausted), `out_of_scope` (the issue left the rule's
 *    team before the run), `issue_not_found` (deleted before the run);
 *  - failed: `action_failed` (an action was rejected; `error` says why), `invalid_rule`
 *    (the stored rule no longer validates), `internal_error`.
 */
export const AUTOMATION_RUN_REASONS = [
  'cycle',
  'max_depth',
  'rate_limited',
  'out_of_scope',
  'issue_not_found',
  'invalid_rule',
  'action_failed',
  'internal_error',
] as const;
export type AutomationRunReason = (typeof AUTOMATION_RUN_REASONS)[number];

export const ACTION_RESULT_STATUSES = [
  /** The action changed something (or delivered notifications / posted a comment). */
  'succeeded',
  /** Nothing to do: the issue already had that value, or no recipient remained. */
  'noop',
  'failed',
  /** Executed, then undone because a later action failed (runs are all-or-nothing). */
  'rolled_back',
  /** Not attempted because an earlier action failed. */
  'not_run',
] as const;
export type ActionResultStatus = (typeof ACTION_RESULT_STATUSES)[number];

// ---------------------------------------------------------------------------------- requests

const descriptionSchema = multilineText(AUTOMATION_DESCRIPTION_MAX, 0).nullable();

export const createAutomationBody = z
  .object({
    name: nameSchema,
    description: descriptionSchema.optional(),
    /** Scope: null (default) = every team's issues; a team id = only that team's issues. */
    teamId: uuidSchema.nullable().default(null),
    enabled: z.boolean().default(true),
    rule: automationRuleSchema,
  })
  .strict();
export type CreateAutomationBody = z.infer<typeof createAutomationBody>;
export type CreateAutomationInput = z.input<typeof createAutomationBody>;

/** The scope (`teamId`) is fixed at creation; create a new rule to change it. */
export const updateAutomationBody = z
  .object({
    name: nameSchema.optional(),
    description: descriptionSchema.optional(),
    /** Enabling a rule (also one disabled automatically) resets its consecutive failure count. */
    enabled: z.boolean().optional(),
    rule: automationRuleSchema.optional(),
    /** Optimistic concurrency: 409 `version_conflict` when the rule changed since this version. */
    version: z.number().int().min(1).optional(),
  })
  .strict()
  .refine(
    (b) => Object.entries(b).some(([k, v]) => k !== 'version' && v !== undefined),
    'Nothing to update',
  );
export type UpdateAutomationBody = z.infer<typeof updateAutomationBody>;
export type UpdateAutomationInput = z.input<typeof updateAutomationBody>;

export const automationParams = z.object({ orgId: uuidSchema, automationId: uuidSchema });

export const listAutomationsQuery = paginationQuery.extend({
  /** A team id (rules scoped to that team) or `none` (org-wide rules only). */
  teamId: z.union([uuidSchema, z.literal('none')]).optional(),
  enabled: queryBoolean.optional(),
  trigger: z.enum(AUTOMATION_TRIGGERS).optional(),
});
export type ListAutomationsQuery = z.infer<typeof listAutomationsQuery>;

export const listAutomationRunsQuery = paginationQuery.extend({
  /** e.g. `?status=failed,skipped` */
  status: csv(z.enum(AUTOMATION_RUN_STATUSES), AUTOMATION_RUN_STATUSES.length).optional(),
});
export type ListAutomationRunsQuery = z.infer<typeof listAutomationRunsQuery>;

/**
 * Dry run: evaluate the rule against an issue's current state as if the trigger event had just
 * happened, and simulate the actions in a transaction that is always rolled back (no changes,
 * events, notifications or runs are recorded).
 */
export const testAutomationBody = z
  .object({
    /** uuid or identifier ("ENG-42") of an issue the caller can read. */
    issue: issueRefSchema,
    /**
     * For `issue.updated` rules: the values the issue had before the simulated change (fields
     * left out are unchanged). Ignored for other triggers, which have no previous snapshot.
     */
    previous: z
      .object({
        stateId: uuidSchema.optional(),
        priority: z
          .number()
          .int()
          .refine((p) => (ISSUE_PRIORITIES as readonly number[]).includes(p), 'Unknown priority')
          .optional(),
        assigneeId: uuidSchema.nullable().optional(),
        labelIds: z.array(uuidSchema).max(LIMITS.labelsPerIssueMax).optional(),
        projectId: uuidSchema.nullable().optional(),
        estimate: z.number().finite().min(0).nullable().optional(),
        title: lineText(LIMITS.titleMax).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
export type TestAutomationBody = z.infer<typeof testAutomationBody>;

// --------------------------------------------------------------------------------- responses

export const automationSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  enabled: z.boolean(),
  /** Null = org-wide rule. */
  teamId: z.uuid().nullable(),
  rule: automationRuleSchema,
  createdBy: userSummarySchema.nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  lastRunAt: isoDateTime.nullable(),
  /** Executed runs (succeeded + failed; skipped runs are not counted). */
  runCount: z.number().int(),
  failureCount: z.number().int(),
  consecutiveFailures: z.number().int(),
  /** Why the rule is disabled when the engine disabled it (after repeated failures). */
  disabledReason: z.string().nullable(),
  version: z.number().int(),
});
export type Automation = z.infer<typeof automationSchema>;

export const actionResultSchema = z.object({
  index: z.number().int(),
  type: z.enum(AUTOMATION_ACTION_TYPES),
  status: z.enum(ACTION_RESULT_STATUSES),
  /** Machine-readable failure code (e.g. `not_found`, `validation_error`, `team_has_no_lead`). */
  code: z.string().nullable(),
  message: z.string().nullable(),
});
export type ActionResult = z.infer<typeof actionResultSchema>;

export const runIssueSchema = z.object({
  id: z.uuid(),
  identifier: z.string(),
  title: z.string(),
});

export const automationRunSchema = z.object({
  id: z.uuid(),
  automationId: z.uuid(),
  eventId: z.uuid(),
  eventType: z.string(),
  /** The issue the run acted on; null when it was deleted since (see `entityId`). */
  issue: runIssueSchema.nullable(),
  entityId: z.uuid().nullable(),
  status: z.enum(AUTOMATION_RUN_STATUSES),
  reason: z.string().nullable(),
  /** Causal depth of the triggering event (0 = caused by a person or integration). */
  depth: z.number().int(),
  actions: z.array(actionResultSchema),
  /** Failure message (redacted, never a stack trace). */
  error: z.string().nullable(),
  createdAt: isoDateTime,
});
export type AutomationRun = z.infer<typeof automationRunSchema>;

export const conditionResultSchema = z.object({
  index: z.number().int(),
  field: z.enum(CONDITION_FIELDS),
  op: z.enum(CONDITION_OPS),
  value: z.unknown().optional(),
  result: z.boolean(),
  actual: z.unknown(),
  previous: z.unknown().optional(),
});
export type ConditionResult = z.infer<typeof conditionResultSchema>;

export const actionPreviewSchema = z.object({
  index: z.number().int(),
  type: z.enum(AUTOMATION_ACTION_TYPES),
  status: z.enum(['would_succeed', 'would_noop', 'would_fail']),
  code: z.string().nullable(),
  message: z.string().nullable(),
  /** Resolved targets, e.g. `{ assigneeId }`, `{ stateId }`, `{ recipients: 3 }`. */
  details: z.record(z.string(), z.unknown()),
});
export type ActionPreview = z.infer<typeof actionPreviewSchema>;

export const automationTestResultSchema = z.object({
  /** True when a real event like this would execute the actions (conditions + scope). */
  wouldRun: z.boolean(),
  conditionsMatch: z.boolean(),
  /** The issue belongs to the rule's team (always true for org-wide rules). */
  inScope: z.boolean(),
  trigger: z.enum(AUTOMATION_TRIGGERS),
  issue: runIssueSchema.extend({ teamId: z.uuid() }),
  conditions: z.array(conditionResultSchema),
  /** Simulated outcome of every action, in order (computed even when the rule would not run). */
  actions: z.array(actionPreviewSchema),
});
export type AutomationTestResult = z.infer<typeof automationTestResultSchema>;
