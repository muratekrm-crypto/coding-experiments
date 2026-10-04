/**
 * API contracts for the projects module (request/response zod schemas + inferred types).
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 *
 * Covers projects, project teams/members, milestones, project dependencies, project updates
 * (status posts), analytics and the project calendar.
 */
import { z } from 'zod';
import { PROJECT_HEALTH, PROJECT_STATUSES } from '../domain/constants';
import { compareDateOnly, diffInDays, isValidDateOnly } from '../utils/dates';
import { extractPlainText, richTextSchema } from '../utils/richtext';
import {
  colorSchema,
  csv,
  dateOnlySchema,
  iconSchema,
  isoDateTime,
  multilineText,
  nameSchema,
  orgParams,
  paginationQuery,
  queryBoolean,
  timeZoneSchema,
  userSummarySchema,
  uuidSchema,
  EMPTY_UPDATE_MESSAGE,
  hasSomeField,
} from './common';

export const projectStatusSchema = z.enum(PROJECT_STATUSES);
export const projectHealthSchema = z.enum(PROJECT_HEALTH);

/** Maximum span of a calendar query (inclusive range, in days). */
export const CALENDAR_MAX_DAYS = 366;
/** Maximum number of projects in one calendar response (`truncated` is set beyond it). */
export const CALENDAR_MAX_PROJECTS = 500;
/** Maximum number of weeks in the analytics created/completed series. */
export const ANALYTICS_MAX_WEEKS = 26;
export const PROJECT_TEAMS_MAX = 20;
export const PROJECT_MEMBERS_MAX = 100;

// ------------------------------------------------------------------------------------ params

export const projectParams = orgParams.extend({ projectId: uuidSchema });
export const projectTeamParams = projectParams.extend({ teamId: uuidSchema });
export const projectMemberParams = projectParams.extend({ userId: uuidSchema });
export const milestoneParams = projectParams.extend({ milestoneId: uuidSchema });
export const dependencyParams = projectParams.extend({ dependsOnProjectId: uuidSchema });
export const projectUpdateParams = projectParams.extend({ updateId: uuidSchema });

// ---------------------------------------------------------------------------------- requests

function checkDateOrder(
  startDate: string | null | undefined,
  targetDate: string | null | undefined,
  ctx: z.RefinementCtx,
): void {
  if (
    startDate &&
    targetDate &&
    isValidDateOnly(startDate) &&
    isValidDateOnly(targetDate) &&
    compareDateOnly(startDate, targetDate) > 0
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['targetDate'],
      message: 'Target date must be on or after the start date',
    });
  }
}

export const createProjectBody = z
  .object({
    name: nameSchema,
    /** ProseMirror JSON; sanitized and canonicalized. */
    description: richTextSchema.nullable().optional(),
    icon: iconSchema.nullable().optional(),
    color: colorSchema.nullable().optional(),
    status: projectStatusSchema.default('planned'),
    /** Must be a member of the organization. The lead is added to the project members. */
    leadId: uuidSchema.nullable().optional(),
    /** Teams the project belongs to; each must be readable by the caller and not archived. */
    teamIds: z.array(uuidSchema).max(PROJECT_TEAMS_MAX).default([]),
    /** Explicit members (organization members). The creator is always added. */
    memberIds: z.array(uuidSchema).max(PROJECT_MEMBERS_MAX).default([]),
    startDate: dateOnlySchema.nullable().optional(),
    targetDate: dateOnlySchema.nullable().optional(),
  })
  .strict()
  .superRefine((v, ctx) => checkDateOrder(v.startDate, v.targetDate, ctx));
export type CreateProjectInput = z.infer<typeof createProjectBody>;

/** Partial update. Dates are validated against the stored values as well (server side). */
export const updateProjectBody = z
  .object({
    name: nameSchema.optional(),
    description: richTextSchema.nullable().optional(),
    icon: iconSchema.nullable().optional(),
    color: colorSchema.nullable().optional(),
    status: projectStatusSchema.optional(),
    leadId: uuidSchema.nullable().optional(),
    startDate: dateOnlySchema.nullable().optional(),
    targetDate: dateOnlySchema.nullable().optional(),
  })
  .strict()
  .refine(hasSomeField, EMPTY_UPDATE_MESSAGE)
  .superRefine((v, ctx) => checkDateOrder(v.startDate, v.targetDate, ctx));
export type UpdateProjectInput = z.infer<typeof updateProjectBody>;

export const deleteProjectBody = z
  .object({
    /** The project name, typed by the user, as a destructive-action confirmation. */
    confirmName: z.string().max(200),
  })
  .strict();

export const listProjectsQuery = paginationQuery.extend({
  /** Comma-separated statuses, e.g. `?status=planned,started`. */
  status: csv(projectStatusSchema, PROJECT_STATUSES.length).optional(),
  teamId: uuidSchema.optional(),
  leadId: uuidSchema.optional(),
  includeArchived: queryBoolean.default(false),
  /** Case-insensitive substring match on the project name. */
  q: z.string().trim().max(100).optional(),
  /** `updated` (default) and `created` sort newest first; `name` sorts A→Z. */
  sort: z.enum(['updated', 'created', 'name']).default('updated'),
});
export type ListProjectsQuery = z.infer<typeof listProjectsQuery>;

export const projectTeamBody = z.object({ teamId: uuidSchema }).strict();
export const projectMemberBody = z.object({ userId: uuidSchema }).strict();

export const createMilestoneBody = z
  .object({
    name: nameSchema,
    description: multilineText(5_000, 0).nullable().optional(),
    targetDate: dateOnlySchema.nullable().optional(),
  })
  .strict();

export const updateMilestoneBody = z
  .object({
    name: nameSchema.optional(),
    description: multilineText(5_000, 0).nullable().optional(),
    targetDate: dateOnlySchema.nullable().optional(),
    /** true marks the milestone completed (sets completedAt), false reopens it. */
    completed: z.boolean().optional(),
  })
  .strict()
  .refine(hasSomeField, EMPTY_UPDATE_MESSAGE);

/** Move a milestone directly after `afterId` (null = to the top). */
export const moveMilestoneBody = z.object({ afterId: uuidSchema.nullable() }).strict();

export const addDependencyBody = z.object({ dependsOnProjectId: uuidSchema }).strict();

const updateBodyText = richTextSchema.refine(
  (doc) => extractPlainText(doc).trim().length > 0,
  'The update must not be empty',
);

export const createProjectUpdateBody = z
  .object({ health: projectHealthSchema, body: updateBodyText })
  .strict();

export const editProjectUpdateBody = z
  .object({ health: projectHealthSchema.optional(), body: updateBodyText.optional() })
  .strict()
  .refine((v) => v.health !== undefined || v.body !== undefined, 'Nothing to update');

export const listProjectUpdatesQuery = paginationQuery;

export const projectAnalyticsQuery = z.object({
  weeks: z.coerce.number().int().min(1).max(ANALYTICS_MAX_WEEKS).default(12),
  /**
   * Week boundaries (Monday 00:00) are computed in this IANA time zone. Raw UTC offsets
   * ("+05:00") are rejected: their sign convention differs between ECMAScript and POSIX/Postgres.
   */
  timeZone: timeZoneSchema
    .refine((tz) => /^[A-Za-z]/.test(tz), 'Use an IANA time zone name such as Europe/Berlin')
    .default('UTC'),
});

export const projectCalendarQuery = z
  .object({ from: dateOnlySchema, to: dateOnlySchema })
  .superRefine((v, ctx) => {
    // Field refinements do not abort object refinements: never do date math on invalid dates.
    if (!isValidDateOnly(v.from) || !isValidDateOnly(v.to)) return;
    if (compareDateOnly(v.from, v.to) > 0) {
      ctx.addIssue({ code: 'custom', path: ['to'], message: '`to` must be on or after `from`' });
    } else if (diffInDays(v.to, v.from) + 1 > CALENDAR_MAX_DAYS) {
      ctx.addIssue({
        code: 'custom',
        path: ['to'],
        message: `The range must not exceed ${CALENDAR_MAX_DAYS} days`,
      });
    }
  });

// --------------------------------------------------------------------------------- responses

export const richTextDocSchema = z.object({
  type: z.literal('doc'),
  content: z.array(z.unknown()),
});

const count = z.number().int().nonnegative();

/** Issue counts per workflow state type. */
export const stateTypeCountsSchema = z.object({
  backlog: count,
  unstarted: count,
  started: count,
  completed: count,
  canceled: count,
});
export type StateTypeCounts = z.infer<typeof stateTypeCountsSchema>;

/**
 * Issue progress. Only non-archived issues in teams the caller can read are counted.
 * `total` is the scope (canceled issues excluded); `percent` = round(100 × completed / total).
 */
export const progressSchema = z.object({
  total: count,
  completed: count,
  started: count,
  canceled: count,
  percent: z.number().int().min(0).max(100),
  scopeByState: stateTypeCountsSchema,
});
export type Progress = z.infer<typeof progressSchema>;

export const teamRefSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  key: z.string(),
  icon: z.string().nullable(),
  color: z.string().nullable(),
});

export const projectRefSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  icon: z.string().nullable(),
  color: z.string().nullable(),
  status: projectStatusSchema,
  archived: z.boolean(),
});
export type ProjectRef = z.infer<typeof projectRefSchema>;

export const projectSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  icon: z.string().nullable(),
  color: z.string().nullable(),
  status: projectStatusSchema,
  health: projectHealthSchema.nullable(),
  leadId: z.uuid().nullable(),
  lead: userSummarySchema.nullable(),
  startDate: z.string().nullable(),
  targetDate: z.string().nullable(),
  /** Linked teams the caller can read. */
  teamIds: z.array(z.uuid()),
  progress: progressSchema,
  createdById: z.uuid().nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  archivedAt: isoDateTime.nullable(),
  completedAt: isoDateTime.nullable(),
});
export type Project = z.infer<typeof projectSchema>;

export const milestoneSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  targetDate: z.string().nullable(),
  position: z.number(),
  completedAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  progress: progressSchema,
});
export type Milestone = z.infer<typeof milestoneSchema>;

export const dependencyEdgeSchema = z.object({
  id: z.uuid(),
  createdAt: isoDateTime,
  /** The other end of the edge. */
  project: projectRefSchema,
});

export const projectDependenciesSchema = z.object({
  /** Projects this project depends on (they block it). Only readable projects are listed. */
  dependsOn: z.array(dependencyEdgeSchema),
  /** Projects that depend on this project. Only readable projects are listed. */
  dependents: z.array(dependencyEdgeSchema),
});
export type ProjectDependencies = z.infer<typeof projectDependenciesSchema>;

export const projectDetailSchema = projectSchema.extend({
  description: richTextDocSchema.nullable(),
  teams: z.array(teamRefSchema),
  members: z.array(userSummarySchema),
  milestones: z.array(milestoneSchema),
  dependencies: projectDependenciesSchema,
  /** UI hints only — the server enforces every rule independently. */
  permissions: z.object({ canUpdate: z.boolean(), canDelete: z.boolean() }),
});
export type ProjectDetail = z.infer<typeof projectDetailSchema>;

export const projectUpdateSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  health: projectHealthSchema,
  body: richTextDocSchema,
  author: userSummarySchema.nullable(),
  edited: z.boolean(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type ProjectUpdate = z.infer<typeof projectUpdateSchema>;

export const projectAnalyticsSchema = z.object({
  projectId: z.uuid(),
  weeks: z.number().int(),
  timeZone: z.string(),
  progress: progressSchema,
  byStateType: stateTypeCountsSchema,
  /**
   * Sorted by total descending; `assignee: null` is the unassigned bucket. Like `progress`,
   * `total` excludes canceled issues, and assignees with no in-scope issues are omitted.
   */
  byAssignee: z.array(
    z.object({
      assignee: userSummarySchema.nullable(),
      total: count,
      completed: count,
      started: count,
    }),
  ),
  /**
   * Oldest week first; `weekStart` is the Monday (YYYY-MM-DD) of each week. Archived issues are
   * included (archiving does not rewrite history); `completed` counts issues whose current state
   * is completed, bucketed by their completion time.
   */
  weekly: z.array(z.object({ weekStart: z.string(), created: count, completed: count })),
});
export type ProjectAnalytics = z.infer<typeof projectAnalyticsSchema>;

/**
 * A readable, non-archived project whose start→target span overlaps the requested range (a
 * single date counts as a one-day span) or that has a milestone due inside it.
 */
export const calendarProjectSchema = z.object({
  project: projectRefSchema.extend({
    health: projectHealthSchema.nullable(),
    leadId: z.uuid().nullable(),
    startDate: z.string().nullable(),
    targetDate: z.string().nullable(),
  }),
  /** Milestones whose target date falls inside the requested range. */
  milestones: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      targetDate: z.string(),
      completedAt: isoDateTime.nullable(),
    }),
  ),
});
export type CalendarProject = z.infer<typeof calendarProjectSchema>;

export const projectCalendarResponse = z.object({
  data: z.array(calendarProjectSchema),
  /** True when more projects matched than the response cap. */
  truncated: z.boolean(),
});
export type ProjectCalendar = z.infer<typeof projectCalendarResponse>;
