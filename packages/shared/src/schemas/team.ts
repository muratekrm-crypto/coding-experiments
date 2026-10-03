import { z } from 'zod';
import { TEAM_ROLES, VISIBILITIES, WORKFLOW_STATE_TYPES } from '../constants.js';
import {
  colorSchema,
  displayText,
  iconSchema,
  idSchema,
  isoDateTime,
  nameSchema,
  plainTextSchema,
  teamKeySchema,
  userSummarySchema,
} from './common.js';

export const createTeamSchema = z.strictObject({
  name: nameSchema,
  key: teamKeySchema,
  description: plainTextSchema(2000).optional(),
  icon: iconSchema.nullable().optional(),
  color: colorSchema.optional(),
  visibility: z.enum(VISIBILITIES).default('PUBLIC'),
});

export const updateTeamSchema = z.strictObject({
  name: nameSchema.optional(),
  key: teamKeySchema.optional(),
  description: plainTextSchema(2000).nullable().optional(),
  icon: iconSchema.nullable().optional(),
  color: colorSchema.optional(),
  visibility: z.enum(VISIBILITIES).optional(),
});

export const addTeamMemberSchema = z.strictObject({
  userId: idSchema,
  role: z.enum(TEAM_ROLES).default('MEMBER'),
});

export const updateTeamMemberSchema = z.strictObject({ role: z.enum(TEAM_ROLES) });

export const workflowStateInputSchema = z.strictObject({
  id: idSchema.optional(),
  name: displayText(60),
  type: z.enum(WORKFLOW_STATE_TYPES),
  color: colorSchema,
  isDefault: z.boolean().default(false),
});

export const updateWorkflowSchema = z.strictObject({
  /** The complete desired list of states, in display order. */
  states: z.array(workflowStateInputSchema).min(1).max(40),
  /** removed state id -> state id (existing, kept) that receives its issues */
  replacements: z.record(z.uuid(), z.uuid()).default({}),
  /** Optional transition restrictions keyed by state id (kept states only). */
  transitions: z.record(z.uuid(), z.array(z.uuid()).max(40)).nullable().default(null),
});

export const createLabelSchema = z.strictObject({
  name: displayText(60),
  color: colorSchema,
  description: plainTextSchema(500).optional(),
  /** Omit for an organization-wide label. */
  teamId: idSchema.nullable().optional(),
});

export const updateLabelSchema = z.strictObject({
  name: displayText(60).optional(),
  color: colorSchema.optional(),
  description: plainTextSchema(500).nullable().optional(),
});

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

export const workflowStateSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(WORKFLOW_STATE_TYPES),
  color: z.string(),
  position: z.number(),
  isDefault: z.boolean(),
});
export type WorkflowStateDto = z.infer<typeof workflowStateSchema>;

export const workflowSchema = z.object({
  id: z.string(),
  teamId: z.string().nullable(),
  name: z.string(),
  states: z.array(workflowStateSchema),
  transitions: z.record(z.string(), z.array(z.string())).nullable(),
});
export type WorkflowDto = z.infer<typeof workflowSchema>;

export const teamSchema = z.object({
  id: z.string(),
  name: z.string(),
  key: z.string(),
  description: z.string().nullable(),
  icon: z.string().nullable(),
  color: z.string(),
  visibility: z.enum(VISIBILITIES),
  archivedAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
  memberCount: z.number().int(),
  viewerRole: z.enum(TEAM_ROLES).nullable(),
  workflowId: z.string(),
});
export type TeamDto = z.infer<typeof teamSchema>;

export const teamMemberSchema = z.object({
  user: userSummarySchema,
  role: z.enum(TEAM_ROLES),
  joinedAt: isoDateTime,
});
export type TeamMemberDto = z.infer<typeof teamMemberSchema>;

export const labelSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
  description: z.string().nullable(),
  teamId: z.string().nullable(),
});
export type LabelDto = z.infer<typeof labelSchema>;
