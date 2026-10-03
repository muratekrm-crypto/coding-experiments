import { z } from 'zod';
import { PROJECT_HEALTH, PROJECT_STATUSES } from '../constants.js';
import {
  colorSchema,
  dateOnlySchema,
  iconSchema,
  idSchema,
  isoDateTime,
  nameSchema,
  queryBoolean,
  queryList,
  richTextSchema,
  userSummarySchema,
} from './common.js';

export const createProjectSchema = z
  .strictObject({
    name: nameSchema,
    description: richTextSchema.optional(),
    icon: iconSchema.nullable().optional(),
    color: colorSchema.optional(),
    status: z.enum(PROJECT_STATUSES).default('PLANNED'),
    leadId: idSchema.nullable().optional(),
    memberIds: z.array(idSchema).max(200).default([]),
    teamIds: z.array(idSchema).max(20).default([]),
    startDate: dateOnlySchema.nullable().optional(),
    targetDate: dateOnlySchema.nullable().optional(),
  })
  .refine((p) => !p.startDate || !p.targetDate || p.startDate <= p.targetDate, {
    message: 'Target date must not precede the start date',
    path: ['targetDate'],
  });

export const updateProjectSchema = z.strictObject({
  name: nameSchema.optional(),
  description: richTextSchema.optional(),
  icon: iconSchema.nullable().optional(),
  color: colorSchema.optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  health: z.enum(PROJECT_HEALTH).nullable().optional(),
  leadId: idSchema.nullable().optional(),
  teamIds: z.array(idSchema).max(20).optional(),
  startDate: dateOnlySchema.nullable().optional(),
  targetDate: dateOnlySchema.nullable().optional(),
  expectedVersion: z.int().min(0).optional(),
});

export const setProjectMembersSchema = z.strictObject({
  memberIds: z.array(idSchema).max(500),
});

export const listProjectsQuerySchema = z.object({
  teamIds: queryList(idSchema, 20).optional(),
  statuses: queryList(z.enum(PROJECT_STATUSES), 6).optional(),
  includeArchived: queryBoolean.default(false),
  limit: z.coerce.number().int().min(1).max(200).default(100),
  cursor: z.string().max(1024).optional(),
});

export const createMilestoneSchema = z.strictObject({
  name: nameSchema,
  description: z.string().max(2000).optional(),
  targetDate: dateOnlySchema.nullable().optional(),
});

export const updateMilestoneSchema = z.strictObject({
  name: nameSchema.optional(),
  description: z.string().max(2000).nullable().optional(),
  targetDate: dateOnlySchema.nullable().optional(),
  sortOrder: z.string().max(256).optional(),
});

export const createProjectDependencySchema = z.strictObject({
  dependsOnProjectId: idSchema,
});

export const createProjectUpdateSchema = z.strictObject({
  body: richTextSchema,
  health: z.enum(PROJECT_HEALTH),
});

export const editProjectUpdateSchema = z.strictObject({
  body: richTextSchema.optional(),
  health: z.enum(PROJECT_HEALTH).optional(),
});

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

export const milestoneSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  targetDate: z.string().nullable(),
  sortOrder: z.string(),
  progress: z.object({ total: z.number().int(), completed: z.number().int() }),
});
export type MilestoneDto = z.infer<typeof milestoneSchema>;

export const projectSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.unknown().nullable(),
  icon: z.string().nullable(),
  color: z.string(),
  status: z.enum(PROJECT_STATUSES),
  health: z.enum(PROJECT_HEALTH).nullable(),
  lead: userSummarySchema.nullable(),
  memberIds: z.array(z.string()),
  teamIds: z.array(z.string()),
  startDate: z.string().nullable(),
  targetDate: z.string().nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  archivedAt: isoDateTime.nullable(),
  completedAt: isoDateTime.nullable(),
  progress: z.object({
    total: z.number().int(),
    completed: z.number().int(),
    started: z.number().int(),
    canceled: z.number().int(),
    percent: z.number(),
  }),
  version: z.number().int(),
});
export type ProjectDto = z.infer<typeof projectSchema>;

export const projectDependencySchema = z.object({
  id: z.string(),
  projectId: z.string(),
  dependsOnProjectId: z.string(),
  dependsOnProjectName: z.string(),
  createdAt: isoDateTime,
});

export const projectUpdateSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  author: userSummarySchema.nullable(),
  body: z.unknown(),
  health: z.enum(PROJECT_HEALTH),
  createdAt: isoDateTime,
  editedAt: isoDateTime.nullable(),
});
export type ProjectUpdateDto = z.infer<typeof projectUpdateSchema>;
