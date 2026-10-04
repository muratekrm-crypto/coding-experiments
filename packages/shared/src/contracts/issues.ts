/**
 * API contracts for the issues module (request/response zod schemas + inferred types).
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 */
import { z } from 'zod';
import { LIMITS, WORKFLOW_STATE_TYPES } from '../domain/constants';
import { compareDateOnly } from '../utils/dates';
import { recurrenceRuleSchema } from '../utils/recurrence';
import { richTextSchema, type RichTextDoc } from '../utils/richtext';
import {
  csv,
  dateOnlySchema,
  isoDateTime,
  pageOf,
  paginationQuery,
  queryBoolean,
  titleSchema,
  userSummarySchema,
  uuidSchema,
} from './common';

// ------------------------------------------------------------------------------ primitives

export const ISSUE_RELATION_INPUT_TYPES = [
  'blocks',
  'blocked_by',
  'relates',
  'duplicates',
  'duplicated_by',
] as const;
/** Relation as seen from one issue (reverse directions are exposed as blocked_by / duplicated_by). */
export type IssueRelationDirection = (typeof ISSUE_RELATION_INPUT_TYPES)[number];

export const ISSUE_SORTS = [
  'updatedAt',
  'createdAt',
  'priority',
  'dueDate',
  'sortOrder',
  'number',
] as const;
export type IssueSort = (typeof ISSUE_SORTS)[number];

export const ISSUE_GROUP_BY = ['state', 'assignee', 'priority', 'project', 'label'] as const;
export type IssueGroupBy = (typeof ISSUE_GROUP_BY)[number];

export const prioritySchema = z.number().int().min(0).max(4);
export const estimateSchema = z.number().min(0).max(1000);
/** A uuid or a human identifier such as "ENG-42". */
export const issueRefSchema = z.string().trim().min(1).max(64);

/**
 * Custom field values keyed by custom field definition id. Values are validated server-side
 * against the definition type (text, number, select option id, YYYY-MM-DD, boolean);
 * `null` removes a value on update.
 */
export const customFieldValuesSchema = z
  .record(z.uuid(), z.union([z.string().max(2000), z.number(), z.boolean(), z.null()]))
  .refine((v) => Object.keys(v).length <= 50, 'Too many custom field values (max 50)');

const datesInOrder = (v: { startDate?: string | null; dueDate?: string | null }) =>
  !v.startDate || !v.dueDate || compareDateOnly(v.startDate, v.dueDate) <= 0;
const DATE_ORDER_MESSAGE = { message: 'startDate must not be after dueDate', path: ['startDate'] };

// ---------------------------------------------------------------------------------- params

export const issueParams = z.object({ orgId: uuidSchema, issueId: issueRefSchema });
export const relationParams = z.object({
  orgId: uuidSchema,
  issueId: issueRefSchema,
  relationId: uuidSchema,
});

// ---------------------------------------------------------------------------------- bodies

export const createIssueBody = z
  .object({
    teamId: uuidSchema,
    /** Required unless a template with a title is applied. */
    title: titleSchema.optional(),
    description: richTextSchema.nullable().optional(),
    /** Defaults to the team's default workflow state. Must belong to the team. */
    stateId: uuidSchema.optional(),
    priority: prioritySchema.optional(),
    assigneeId: uuidSchema.nullable().optional(),
    labelIds: z.array(uuidSchema).max(LIMITS.labelsPerIssueMax).optional(),
    projectId: uuidSchema.nullable().optional(),
    milestoneId: uuidSchema.nullable().optional(),
    parentId: uuidSchema.nullable().optional(),
    estimate: estimateSchema.nullable().optional(),
    dueDate: dateOnlySchema.nullable().optional(),
    startDate: dateOnlySchema.nullable().optional(),
    customFields: customFieldValuesSchema.optional(),
    recurrence: recurrenceRuleSchema.nullable().optional(),
    /** Issue template whose defaults apply to fields not given explicitly. */
    templateId: uuidSchema.optional(),
    /** Pending uploads (by the caller) to attach to the new issue. */
    attachmentIds: z.array(uuidSchema).max(20).optional(),
  })
  .strict()
  .refine(datesInOrder, DATE_ORDER_MESSAGE);
export type CreateIssueBody = z.infer<typeof createIssueBody>;

export const updateIssueBody = z
  .object({
    /** Optimistic concurrency: when given and stale, the update fails with 409 version_conflict. */
    version: z.number().int().min(1).optional(),
    title: titleSchema.optional(),
    description: richTextSchema.nullable().optional(),
    stateId: uuidSchema.optional(),
    priority: prioritySchema.optional(),
    assigneeId: uuidSchema.nullable().optional(),
    /** Replaces the label set. Mutually exclusive with addLabelIds / removeLabelIds. */
    labelIds: z.array(uuidSchema).max(LIMITS.labelsPerIssueMax).optional(),
    addLabelIds: z.array(uuidSchema).max(LIMITS.labelsPerIssueMax).optional(),
    removeLabelIds: z.array(uuidSchema).max(LIMITS.labelsPerIssueMax).optional(),
    projectId: uuidSchema.nullable().optional(),
    milestoneId: uuidSchema.nullable().optional(),
    /** Convert to a sub-issue (cycles are rejected) or back to a top-level issue (null). */
    parentId: uuidSchema.nullable().optional(),
    estimate: estimateSchema.nullable().optional(),
    dueDate: dateOnlySchema.nullable().optional(),
    startDate: dateOnlySchema.nullable().optional(),
    /** Merged into the existing values; a null value removes that field. */
    customFields: customFieldValuesSchema.optional(),
    recurrence: recurrenceRuleSchema.nullable().optional(),
    /** Move to another team: new number, state mapped by type, team-only labels dropped. */
    teamId: uuidSchema.optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).some((k) => k !== 'version'), {
    message: 'Nothing to update',
  })
  .refine((v) => v.labelIds === undefined || (!v.addLabelIds && !v.removeLabelIds), {
    message: 'Use either labelIds or addLabelIds/removeLabelIds',
    path: ['labelIds'],
  })
  .refine(datesInOrder, DATE_ORDER_MESSAGE);
export type UpdateIssueBody = z.infer<typeof updateIssueBody>;

export const moveIssueBody = z
  .object({
    /** Target board column (must belong to the issue's team). */
    stateId: uuidSchema,
    /** The issue that should end up directly ABOVE the moved issue (preceding it). */
    beforeIssueId: uuidSchema.optional(),
    /** The issue that should end up directly BELOW the moved issue (following it). */
    afterIssueId: uuidSchema.optional(),
  })
  .strict();
export type MoveIssueBody = z.infer<typeof moveIssueBody>;

export const bulkPatchSchema = z
  .object({
    stateId: uuidSchema.optional(),
    assigneeId: uuidSchema.nullable().optional(),
    priority: prioritySchema.optional(),
    projectId: uuidSchema.nullable().optional(),
    milestoneId: uuidSchema.nullable().optional(),
    addLabelIds: z.array(uuidSchema).max(LIMITS.labelsPerIssueMax).optional(),
    removeLabelIds: z.array(uuidSchema).max(LIMITS.labelsPerIssueMax).optional(),
    /** true archives, false restores. */
    archive: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

export const bulkUpdateBody = z
  .object({
    issueIds: z.array(uuidSchema).min(1).max(LIMITS.bulkMax),
    patch: bulkPatchSchema,
  })
  .strict();
export type BulkUpdateBody = z.infer<typeof bulkUpdateBody>;

export const BULK_FAILURE_CODES = [
  'not_found',
  'forbidden',
  'unprocessable',
  'invalid_state',
  'invalid_label',
  'invalid_assignee',
  'invalid_milestone',
  'too_many_labels',
] as const;
export type BulkFailureCode = (typeof BULK_FAILURE_CODES)[number];

export const bulkUpdateResponse = z.object({
  updated: z.array(z.uuid()),
  failed: z.array(z.object({ id: z.string(), code: z.enum(BULK_FAILURE_CODES) })),
});
export type BulkUpdateResponse = z.infer<typeof bulkUpdateResponse>;

export const duplicateIssueBody = z.object({ title: titleSchema.optional() }).strict().default({});

export const addRelationBody = z
  .object({
    type: z.enum(ISSUE_RELATION_INPUT_TYPES),
    /** uuid or identifier (e.g. "ENG-42") of the other issue. */
    relatedIssueId: issueRefSchema,
  })
  .strict();
export type AddRelationBody = z.infer<typeof addRelationBody>;

// ----------------------------------------------------------------------------------- queries

const meOrUuid = z.union([z.literal('me'), uuidSchema]);

/** Shared filters of the list and counts endpoints. */
export const issueFilterShape = {
  teamId: uuidSchema.optional(),
  stateIds: csv(uuidSchema).optional(),
  stateTypes: csv(z.enum(WORKFLOW_STATE_TYPES), 5).optional(),
  /** A user id, "me", or "none" (unassigned). */
  assigneeId: z.union([z.literal('me'), z.literal('none'), uuidSchema]).optional(),
  creatorId: meOrUuid.optional(),
  /** A project id or "none". */
  projectId: z.union([z.literal('none'), uuidSchema]).optional(),
  milestoneId: uuidSchema.optional(),
  /** Issues carrying ANY of these labels. */
  labelIds: csv(uuidSchema, LIMITS.labelsPerIssueMax).optional(),
  priorities: csv(z.enum(['0', '1', '2', '3', '4']), 5)
    .transform((v) => v.map(Number))
    .optional(),
  /** A parent issue id, or "none" for top-level issues. */
  parentId: z.union([z.literal('none'), uuidSchema]).optional(),
  dueFrom: dateOnlySchema.optional(),
  dueTo: dateOnlySchema.optional(),
  /** Title substring or identifier ("ENG-42", "42"). */
  q: z.string().trim().max(LIMITS.searchQueryMax).optional(),
  includeArchived: queryBoolean.optional(),
};

export const listIssuesQuery = z.object({
  ...issueFilterShape,
  sort: z.enum(ISSUE_SORTS).default('updatedAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  ...paginationQuery.shape,
});
export type ListIssuesQuery = z.infer<typeof listIssuesQuery>;
export type IssueFilters = Omit<ListIssuesQuery, 'sort' | 'order' | 'cursor' | 'limit'>;

export const issueCountsQuery = z.object({
  ...issueFilterShape,
  groupBy: z.enum(ISSUE_GROUP_BY),
});

export const calendarQuery = z
  .object({
    from: dateOnlySchema,
    to: dateOnlySchema,
    teamId: uuidSchema.optional(),
    assigneeId: meOrUuid.optional(),
    projectId: uuidSchema.optional(),
  })
  .refine((v) => compareDateOnly(v.from, v.to) <= 0, {
    message: 'from must not be after to',
    path: ['from'],
  });

// --------------------------------------------------------------------------------- responses

const richTextDocResponse = z.custom<RichTextDoc>(
  (v) =>
    typeof v === 'object' &&
    v !== null &&
    (v as { type?: unknown }).type === 'doc' &&
    Array.isArray((v as { content?: unknown }).content),
  'Expected a rich text document',
);

export const workflowStateSummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  type: z.enum(WORKFLOW_STATE_TYPES),
  color: z.string(),
});

export const teamSummarySchema = z.object({ id: z.uuid(), key: z.string(), name: z.string() });
export const labelSummarySchema = z.object({ id: z.uuid(), name: z.string(), color: z.string() });
export const projectSummarySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  icon: z.string().nullable(),
  color: z.string().nullable(),
});
export const milestoneSummarySchema = z.object({ id: z.uuid(), name: z.string() });

/** Minimal reference to another issue (parent, relations). */
export const issueRefSummarySchema = z.object({
  id: z.uuid(),
  identifier: z.string(),
  title: z.string(),
  state: workflowStateSummarySchema,
});

export const issueSummarySchema = z.object({
  id: z.uuid(),
  identifier: z.string(),
  number: z.number().int(),
  title: z.string(),
  priority: prioritySchema,
  estimate: z.number().nullable(),
  dueDate: z.string().nullable(),
  startDate: z.string().nullable(),
  sortOrder: z.number(),
  team: teamSummarySchema,
  state: workflowStateSummarySchema,
  assignee: userSummarySchema.nullable(),
  creator: userSummarySchema.nullable(),
  labels: z.array(labelSummarySchema),
  project: projectSummarySchema.nullable(),
  milestone: milestoneSummarySchema.nullable(),
  /** Null when the issue has no parent or the viewer cannot read the parent's team. */
  parent: issueRefSummarySchema.nullable(),
  /** Non-archived sub-issues in teams the viewer can read; completed = completed or canceled. */
  subIssues: z.object({ total: z.number().int(), completed: z.number().int() }),
  customFields: z.record(z.string(), z.unknown()),
  isRecurring: z.boolean(),
  version: z.number().int(),
  startedAt: isoDateTime.nullable(),
  completedAt: isoDateTime.nullable(),
  canceledAt: isoDateTime.nullable(),
  archivedAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type IssueSummary = z.infer<typeof issueSummarySchema>;

export const issueRelationSchema = z.object({
  /** Relation row id (use it to remove the relation). */
  id: z.uuid(),
  type: z.enum(ISSUE_RELATION_INPUT_TYPES),
  issue: issueRefSummarySchema,
});
export type IssueRelation = z.infer<typeof issueRelationSchema>;

export const issueSchema = issueSummarySchema.extend({
  description: richTextDocResponse.nullable(),
  recurrence: z.object({ rule: recurrenceRuleSchema, nextDate: z.string().nullable() }).nullable(),
  /** Relations to issues the viewer can read. */
  relations: z.array(issueRelationSchema),
  watcherCount: z.number().int(),
  isWatching: z.boolean(),
});
export type Issue = z.infer<typeof issueSchema>;

export const issueResponse = z.object({ data: issueSchema });
export const issuePage = pageOf(issueSummarySchema);

export const issueCountsResponse = z.object({
  groupBy: z.enum(ISSUE_GROUP_BY),
  /** key: state id / assignee id / priority ("0"–"4") / project id / label id; null = none. */
  data: z.array(z.object({ key: z.string().nullable(), count: z.number().int() })),
  /** Number of distinct issues matching the filters. */
  total: z.number().int(),
});
export type IssueCounts = z.infer<typeof issueCountsResponse>;

export const calendarResponse = z.object({
  data: z.array(issueSummarySchema),
  /** True when the range held more issues than the response cap (500). */
  truncated: z.boolean(),
});

export const watchersResponse = z.object({
  data: z.array(userSummarySchema),
});

export const watchStateResponse = z.object({
  data: z.object({ isWatching: z.boolean(), watcherCount: z.number().int() }),
});

export const relationResponse = z.object({ data: issueRelationSchema });
