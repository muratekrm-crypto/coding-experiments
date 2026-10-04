/**
 * API contracts for the views module (request/response zod schemas + inferred types).
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 *
 * A saved view is a named issue-list configuration. `config.filters` mirror the query
 * parameters of GET …/issues (as JSON values instead of comma-separated strings); the view's
 * `teamId` / `projectId` scope maps to the list's `teamId` / `projectId` parameters.
 */
import { z } from 'zod';
import { LIMITS, WORKFLOW_STATE_TYPES } from '../domain/constants';
import {
  dateOnlySchema,
  isoDateTime,
  lineText,
  nameSchema,
  pageInfoSchema,
  paginationQuery,
  userSummarySchema,
  uuidSchema,
} from './common';

export const VIEW_LAYOUTS = ['list', 'board'] as const;
export const VIEW_SORT_FIELDS = [
  'updatedAt',
  'createdAt',
  'priority',
  'dueDate',
  'sortOrder',
  'number',
] as const;
export const VIEW_GROUP_BY = [
  'none',
  'state',
  'stateType',
  'assignee',
  'priority',
  'project',
  'milestone',
  'label',
  'team',
] as const;
export const VIEW_COLUMNS = [
  'identifier',
  'title',
  'state',
  'priority',
  'assignee',
  'labels',
  'project',
  'milestone',
  'estimate',
  'dueDate',
  'startDate',
  'team',
  'creator',
  'createdAt',
  'updatedAt',
] as const;
export const DEFAULT_VIEW_COLUMNS = [
  'identifier',
  'title',
  'state',
  'priority',
  'assignee',
  'labels',
  'dueDate',
] as const satisfies readonly (typeof VIEW_COLUMNS)[number][];

const unique = <T>(values: readonly T[]) => new Set(values).size === values.length;

export const viewFiltersSchema = z
  .object({
    stateIds: z.array(uuidSchema).max(50).refine(unique).optional(),
    stateTypes: z
      .array(z.enum(WORKFLOW_STATE_TYPES))
      .max(WORKFLOW_STATE_TYPES.length)
      .refine(unique)
      .optional(),
    /** 'me' = whoever opens the view; 'none' = unassigned. */
    assigneeId: z.union([z.literal('me'), z.literal('none'), uuidSchema]).optional(),
    creatorId: z.union([z.literal('me'), uuidSchema]).optional(),
    projectId: uuidSchema.optional(),
    milestoneId: uuidSchema.optional(),
    labelIds: z.array(uuidSchema).max(LIMITS.labelsPerIssueMax).refine(unique).optional(),
    priorities: z.array(z.number().int().min(0).max(4)).max(5).refine(unique).optional(),
    /** 'none' = top-level issues only. */
    parentId: z.union([z.literal('none'), uuidSchema]).optional(),
    dueFrom: dateOnlySchema.optional(),
    dueTo: dateOnlySchema.optional(),
    q: lineText(LIMITS.searchQueryMax).optional(),
    includeArchived: z.boolean().optional(),
  })
  .strict()
  .refine((f) => !f.dueFrom || !f.dueTo || f.dueFrom <= f.dueTo, {
    message: 'dueFrom must not be after dueTo',
    path: ['dueTo'],
  });
export type ViewFilters = z.infer<typeof viewFiltersSchema>;

export const viewConfigSchema = z
  .object({
    layout: z.enum(VIEW_LAYOUTS).default('list'),
    filters: viewFiltersSchema.prefault({}),
    sort: z
      .object({
        field: z.enum(VIEW_SORT_FIELDS),
        direction: z.enum(['asc', 'desc']).default('desc'),
      })
      .strict()
      .default({ field: 'updatedAt', direction: 'desc' }),
    groupBy: z.enum(VIEW_GROUP_BY).default('none'),
    visibleColumns: z
      .array(z.enum(VIEW_COLUMNS))
      .min(1)
      .max(VIEW_COLUMNS.length)
      .refine(unique, 'Columns must be unique')
      .default([...DEFAULT_VIEW_COLUMNS]),
  })
  .strict()
  .refine((c) => c.layout !== 'board' || c.groupBy !== 'none', {
    message: 'Board layouts need a groupBy (the board columns)',
    path: ['groupBy'],
  });
export type ViewConfig = z.output<typeof viewConfigSchema>;

export const viewParams = z.object({ orgId: uuidSchema, viewId: uuidSchema });

export const createViewBody = z
  .object({
    name: nameSchema,
    teamId: uuidSchema.nullable().optional(),
    projectId: uuidSchema.nullable().optional(),
    shared: z.boolean().default(false),
    config: viewConfigSchema.prefault({}),
  })
  .strict();

export const updateViewBody = z
  .object({
    name: nameSchema.optional(),
    teamId: uuidSchema.nullable().optional(),
    projectId: uuidSchema.nullable().optional(),
    shared: z.boolean().optional(),
    /** Replaces the whole configuration. */
    config: viewConfigSchema.optional(),
  })
  .strict()
  .refine((b) => Object.values(b).some((v) => v !== undefined), 'Provide at least one field');

export const listViewsQuery = paginationQuery.extend({
  teamId: uuidSchema.optional(),
  projectId: uuidSchema.optional(),
  scope: z.enum(['all', 'mine', 'shared']).default('all'),
});

export const savedViewSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  teamId: z.uuid().nullable(),
  projectId: z.uuid().nullable(),
  shared: z.boolean(),
  isOwner: z.boolean(),
  owner: userSummarySchema.nullable(),
  config: viewConfigSchema,
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type SavedView = z.infer<typeof savedViewSchema>;

export const savedViewResponse = z.object({ data: savedViewSchema });
export const savedViewPage = z.object({ data: z.array(savedViewSchema), pageInfo: pageInfoSchema });
