/**
 * API contracts for team workflow states (request/response zod schemas + inferred types).
 * Every resulting configuration is validated server-side with `validateWorkflow`
 * (packages/shared/src/workflow/validate.ts); violations are reported as 422 with
 * `details.violations`, duplicate names as 409.
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 */
import { z } from 'zod';
import { WORKFLOW_STATE_TYPES } from '../domain/constants';
import { MAX_WORKFLOW_STATES } from '../workflow/validate';
import {
  colorSchema,
  isoDateTime,
  lineText,
  uuidSchema,
  EMPTY_UPDATE_MESSAGE,
  hasSomeField,
} from './common';

export const workflowStateParams = z.object({
  orgId: uuidSchema,
  teamId: uuidSchema,
  stateId: uuidSchema,
});

export const workflowStateNameSchema = lineText(40);

export const createWorkflowStateBody = z
  .object({
    name: workflowStateNameSchema,
    type: z.enum(WORKFLOW_STATE_TYPES),
    color: colorSchema,
    /** Position within its type group; defaults to the end of the group. */
    position: z.number().finite().optional(),
    /** Make this the team's default state for new issues (must be backlog/unstarted). */
    isDefault: z.boolean().default(false),
  })
  .strict();

export const updateWorkflowStateBody = z
  .object({
    name: workflowStateNameSchema.optional(),
    type: z.enum(WORKFLOW_STATE_TYPES).optional(),
    color: colorSchema.optional(),
    position: z.number().finite().optional(),
  })
  .strict()
  .refine(hasSomeField, EMPTY_UPDATE_MESSAGE);

export const reorderWorkflowStatesBody = z
  .object({
    /** Every state of the team exactly once, in the desired display order. */
    stateIds: z.array(uuidSchema).min(1).max(MAX_WORKFLOW_STATES),
  })
  .strict();

export const deleteWorkflowStateQuery = z.object({
  /** Required when issues use the state: they are moved here in the same transaction. */
  replacementStateId: uuidSchema.optional(),
});

export const workflowStateSchema = z.object({
  id: z.uuid(),
  teamId: z.uuid(),
  name: z.string(),
  type: z.enum(WORKFLOW_STATE_TYPES),
  color: z.string(),
  position: z.number(),
  isDefault: z.boolean(),
  /** Issues (including archived ones) currently in this state. */
  issueCount: z.number().int().nonnegative(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type WorkflowState = z.infer<typeof workflowStateSchema>;
