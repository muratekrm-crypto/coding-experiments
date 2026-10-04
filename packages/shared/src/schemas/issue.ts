import { z } from 'zod';
import { ISSUE_RELATION_TYPES, LIMITS, WORKFLOW_STATE_TYPES } from '../constants.js';
import { recurrenceRuleSchema } from '../utils/recurrence.js';
import {
  dateOnlySchema,
  displayText,
  idSchema,
  isoDateTime,
  nameSchema,
  orderKeySchema,
  queryBoolean,
  queryList,
  richTextSchema,
  titleSchema,
  userSummarySchema,
} from './common.js';
import { labelSchema, workflowStateSchema } from './team.js';

const prioritySchema = z.int().min(0).max(4);
const estimateSchema = z.number().min(0).max(1000);

/** Custom field values keyed by definition id; validated against definitions server-side. */
const customFieldsSchema = z
  .record(z.uuid(), z.unknown())
  .refine((v) => Object.keys(v).length <= 50, {
    message: 'Too many custom fields',
  });

export const createIssueSchema = z.strictObject({
  teamId: idSchema,
  title: titleSchema,
  description: richTextSchema.optional(),
  stateId: idSchema.optional(),
  priority: prioritySchema.default(0),
  assigneeId: idSchema.nullable().optional(),
  projectId: idSchema.nullable().optional(),
  milestoneId: idSchema.nullable().optional(),
  estimate: estimateSchema.nullable().optional(),
  dueDate: dateOnlySchema.nullable().optional(),
  startDate: dateOnlySchema.nullable().optional(),
  labelIds: z.array(idSchema).max(LIMITS.labelsPerIssueMax).default([]),
  parentId: idSchema.nullable().optional(),
  templateId: idSchema.optional(),
  recurrence: recurrenceRuleSchema.nullable().optional(),
  customFields: customFieldsSchema.optional(),
  /** Client-generated key that makes retried submissions idempotent. */
  clientMutationId: z
    .string()
    .regex(/^[A-Za-z0-9_-]{8,64}$/)
    .optional(),
  /** Insert position for manual ordering (board drag & drop). */
  sortOrder: orderKeySchema.optional(),
});
export type CreateIssueInput = z.infer<typeof createIssueSchema>;

export const updateIssueSchema = z.strictObject({
  title: titleSchema.optional(),
  description: richTextSchema.optional(),
  stateId: idSchema.optional(),
  priority: prioritySchema.optional(),
  assigneeId: idSchema.nullable().optional(),
  projectId: idSchema.nullable().optional(),
  milestoneId: idSchema.nullable().optional(),
  estimate: estimateSchema.nullable().optional(),
  dueDate: dateOnlySchema.nullable().optional(),
  startDate: dateOnlySchema.nullable().optional(),
  labelIds: z.array(idSchema).max(LIMITS.labelsPerIssueMax).optional(),
  parentId: idSchema.nullable().optional(),
  recurrence: recurrenceRuleSchema.nullable().optional(),
  customFields: customFieldsSchema.optional(),
  sortOrder: orderKeySchema.optional(),
  /**
   * Optimistic concurrency: when provided, the update only applies if the issue is
   * still at this version, otherwise the API answers 409 VERSION_CONFLICT.
   */
  expectedVersion: z.int().min(0).optional(),
});
export type UpdateIssueInput = z.infer<typeof updateIssueSchema>;

export const bulkUpdateIssuesSchema = z.strictObject({
  issueIds: z.array(idSchema).min(1).max(LIMITS.bulkEditMax),
  changes: z
    .strictObject({
      stateId: idSchema.optional(),
      priority: prioritySchema.optional(),
      assigneeId: idSchema.nullable().optional(),
      projectId: idSchema.nullable().optional(),
      milestoneId: idSchema.nullable().optional(),
      addLabelIds: z.array(idSchema).max(LIMITS.labelsPerIssueMax).optional(),
      removeLabelIds: z.array(idSchema).max(LIMITS.labelsPerIssueMax).optional(),
      dueDate: dateOnlySchema.nullable().optional(),
      archived: z.boolean().optional(),
    })
    .refine((c) => Object.keys(c).length > 0, { message: 'No changes provided' }),
});

export const moveIssueSchema = z.strictObject({
  teamId: idSchema,
  stateId: idSchema.optional(),
});

export const createRelationSchema = z.strictObject({
  type: z.enum(ISSUE_RELATION_TYPES),
  relatedIssueId: idSchema,
});

export const ISSUE_SORT_FIELDS = [
  'manual',
  'priority',
  'createdAt',
  'updatedAt',
  'dueDate',
  'title',
  'number',
] as const;
export type IssueSortField = (typeof ISSUE_SORT_FIELDS)[number];
export const ISSUE_GROUP_BY = [
  'none',
  'state',
  'assignee',
  'priority',
  'project',
  'label',
] as const;
export type IssueGroupBy = (typeof ISSUE_GROUP_BY)[number];

const idOrNone = z.union([idSchema, z.literal('none')]);
const idOrMeOrNone = z.union([idSchema, z.literal('none'), z.literal('me')]);

/** Structured filter stored in saved views. */
export const issueFilterSchema = z.strictObject({
  teamIds: z.array(idSchema).max(50).optional(),
  projectIds: z.array(idOrNone).max(50).optional(),
  milestoneIds: z.array(idSchema).max(50).optional(),
  stateIds: z.array(idSchema).max(100).optional(),
  stateTypes: z.array(z.enum(WORKFLOW_STATE_TYPES)).max(5).optional(),
  assigneeIds: z.array(idOrMeOrNone).max(100).optional(),
  creatorIds: z
    .array(z.union([idSchema, z.literal('me')]))
    .max(100)
    .optional(),
  labelIds: z.array(idSchema).max(50).optional(),
  priorities: z.array(prioritySchema).max(5).optional(),
  dueAfter: dateOnlySchema.optional(),
  dueBefore: dateOnlySchema.optional(),
  search: z.string().trim().max(LIMITS.searchQueryMax).optional(),
  includeArchived: z.boolean().optional(),
  parentId: idOrNone.optional(),
});
export type IssueFilter = z.infer<typeof issueFilterSchema>;

/**
 * Query-string form of the issue list request. The web client keeps exactly these
 * parameters in the URL, so a copied URL reproduces the same list.
 */
export const issueListQuerySchema = z.object({
  team: queryList(idSchema, 50).optional(),
  project: queryList(idOrNone, 50).optional(),
  milestone: queryList(idSchema, 50).optional(),
  state: queryList(idSchema, 100).optional(),
  stateType: queryList(z.enum(WORKFLOW_STATE_TYPES), 5).optional(),
  assignee: queryList(idOrMeOrNone, 100).optional(),
  creator: queryList(z.union([idSchema, z.literal('me')]), 100).optional(),
  label: queryList(idSchema, 50).optional(),
  priority: queryList(z.coerce.number().int().min(0).max(4), 5).optional(),
  dueAfter: dateOnlySchema.optional(),
  dueBefore: dateOnlySchema.optional(),
  q: z.string().trim().max(LIMITS.searchQueryMax).optional(),
  archived: queryBoolean.optional(),
  parent: idOrNone.optional(),
  sort: z.enum(ISSUE_SORT_FIELDS).default('manual'),
  dir: z.enum(['asc', 'desc']).default('asc'),
  limit: z.coerce.number().int().min(1).max(LIMITS.pageSizeMax).default(LIMITS.pageSizeDefault),
  cursor: z.string().max(1024).optional(),
});
export type IssueListQuery = z.infer<typeof issueListQuerySchema>;

export function listQueryToFilter(q: IssueListQuery): IssueFilter {
  const f: IssueFilter = {};
  if (q.team) f.teamIds = q.team;
  if (q.project) f.projectIds = q.project;
  if (q.milestone) f.milestoneIds = q.milestone;
  if (q.state) f.stateIds = q.state;
  if (q.stateType) f.stateTypes = q.stateType;
  if (q.assignee) f.assigneeIds = q.assignee;
  if (q.creator) f.creatorIds = q.creator;
  if (q.label) f.labelIds = q.label;
  if (q.priority) f.priorities = q.priority;
  if (q.dueAfter) f.dueAfter = q.dueAfter;
  if (q.dueBefore) f.dueBefore = q.dueBefore;
  if (q.q) f.search = q.q;
  if (q.archived !== undefined) f.includeArchived = q.archived;
  if (q.parent) f.parentId = q.parent;
  return f;
}

/** Inverse of `listQueryToFilter`, used to open saved views as URLs. */
export function filterToSearchParams(f: IssueFilter): URLSearchParams {
  const p = new URLSearchParams();
  const list = (key: string, v: readonly (string | number)[] | undefined) => {
    if (v && v.length > 0) p.set(key, v.join(','));
  };
  list('team', f.teamIds);
  list('project', f.projectIds);
  list('milestone', f.milestoneIds);
  list('state', f.stateIds);
  list('stateType', f.stateTypes);
  list('assignee', f.assigneeIds);
  list('creator', f.creatorIds);
  list('label', f.labelIds);
  list('priority', f.priorities);
  if (f.dueAfter) p.set('dueAfter', f.dueAfter);
  if (f.dueBefore) p.set('dueBefore', f.dueBefore);
  if (f.search) p.set('q', f.search);
  if (f.includeArchived) p.set('archived', 'true');
  if (f.parentId) p.set('parent', f.parentId);
  return p;
}

export const createCommentSchema = z.strictObject({
  body: richTextSchema,
  parentId: idSchema.optional(),
  clientMutationId: z
    .string()
    .regex(/^[A-Za-z0-9_-]{8,64}$/)
    .optional(),
});

export const updateCommentSchema = z.strictObject({ body: richTextSchema });

export const reactionSchema = z.strictObject({
  emoji: z
    .string()
    .min(1)
    .max(LIMITS.reactionEmojiMax)
    .refine(
      (v) =>
        /^(?:[\p{Extended_Pictographic}\p{Emoji_Component}]|\u200D|\uFE0F)+$/u.test(v) ||
        /^:[a-z0-9_+-]{1,30}:$/.test(v),
      {
        message: 'Expected an emoji',
      },
    ),
});

export const createIssueTemplateSchema = z.strictObject({
  name: nameSchema,
  teamId: idSchema.nullable().optional(),
  template: z.strictObject({
    title: z.string().max(LIMITS.titleMax).optional(),
    description: richTextSchema.optional(),
    priority: prioritySchema.optional(),
    labelIds: z.array(idSchema).max(LIMITS.labelsPerIssueMax).optional(),
    estimate: estimateSchema.nullable().optional(),
    stateId: idSchema.optional(),
  }),
});

export const updateIssueTemplateSchema = createIssueTemplateSchema.partial().strict();

export const savedViewConfigSchema = z.strictObject({
  filter: issueFilterSchema.default({}),
  sort: z.enum(ISSUE_SORT_FIELDS).default('manual'),
  direction: z.enum(['asc', 'desc']).default('asc'),
  groupBy: z.enum(ISSUE_GROUP_BY).default('state'),
  layout: z.enum(['list', 'board', 'calendar']).default('list'),
  columns: z
    .array(
      z.enum([
        'identifier',
        'title',
        'status',
        'priority',
        'assignee',
        'labels',
        'project',
        'estimate',
        'dueDate',
        'createdAt',
        'updatedAt',
      ]),
    )
    .max(20)
    .default(['identifier', 'title', 'status', 'priority', 'assignee', 'labels', 'dueDate']),
});
export type SavedViewConfig = z.infer<typeof savedViewConfigSchema>;

export const createSavedViewSchema = z.strictObject({
  name: displayText(80),
  teamId: idSchema.nullable().optional(),
  shared: z.boolean().default(false),
  config: savedViewConfigSchema,
});

export const updateSavedViewSchema = z.strictObject({
  name: displayText(80).optional(),
  shared: z.boolean().optional(),
  config: savedViewConfigSchema.optional(),
});

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

export const issueSummarySchema = z.object({
  id: z.string(),
  identifier: z.string(),
  number: z.number().int(),
  teamId: z.string(),
  title: z.string(),
  state: workflowStateSchema,
  priority: z.number().int(),
  assignee: userSummarySchema.nullable(),
  projectId: z.string().nullable(),
  milestoneId: z.string().nullable(),
  labels: z.array(labelSchema),
  estimate: z.number().nullable(),
  dueDate: z.string().nullable(),
  startDate: z.string().nullable(),
  parentId: z.string().nullable(),
  sortOrder: z.string(),
  subIssueCount: z.number().int(),
  commentCount: z.number().int(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  completedAt: isoDateTime.nullable(),
  archivedAt: isoDateTime.nullable(),
  version: z.number().int(),
});
export type IssueSummary = z.infer<typeof issueSummarySchema>;

export const issueRelationSchema = z.object({
  id: z.string(),
  type: z.enum(ISSUE_RELATION_TYPES),
  /** `outgoing`: this issue → related; `incoming`: related → this issue (e.g. blocked-by). */
  direction: z.enum(['outgoing', 'incoming']),
  issue: z.object({
    id: z.string(),
    identifier: z.string(),
    title: z.string(),
    stateType: z.enum(WORKFLOW_STATE_TYPES),
  }),
});
export type IssueRelationDto = z.infer<typeof issueRelationSchema>;

export const issueDetailSchema = issueSummarySchema.extend({
  description: z.unknown().nullable(),
  creator: userSummarySchema.nullable(),
  parent: z.object({ id: z.string(), identifier: z.string(), title: z.string() }).nullable(),
  subIssues: z.array(issueSummarySchema),
  relations: z.array(issueRelationSchema),
  watcherIds: z.array(z.string()),
  viewerIsWatching: z.boolean(),
  recurrence: z.unknown().nullable(),
  customFields: z.record(z.string(), z.unknown()),
  startedAt: isoDateTime.nullable(),
  canceledAt: isoDateTime.nullable(),
  deletedAt: isoDateTime.nullable(),
  viewerPermissions: z.object({ update: z.boolean(), delete: z.boolean(), comment: z.boolean() }),
});
export type IssueDetail = z.infer<typeof issueDetailSchema>;

export const reactionSummarySchema = z.object({
  emoji: z.string(),
  count: z.number().int(),
  userIds: z.array(z.string()),
});

export const commentSchema = z.object({
  id: z.string(),
  parentId: z.string().nullable(),
  author: userSummarySchema.nullable(),
  body: z.unknown().nullable(),
  createdAt: isoDateTime,
  editedAt: isoDateTime.nullable(),
  deletedAt: isoDateTime.nullable(),
  reactions: z.array(reactionSummarySchema),
  replyCount: z.number().int(),
});
export type CommentDto = z.infer<typeof commentSchema>;

export const issueTemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  teamId: z.string().nullable(),
  template: z.record(z.string(), z.unknown()),
  createdAt: isoDateTime,
});

export const savedViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  teamId: z.string().nullable(),
  shared: z.boolean(),
  ownerId: z.string(),
  config: savedViewConfigSchema,
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type SavedViewDto = z.infer<typeof savedViewSchema>;

export const bulkUpdateResultSchema = z.object({
  updated: z.array(z.string()),
  failed: z.array(z.object({ id: z.string(), code: z.string(), message: z.string() })),
});
