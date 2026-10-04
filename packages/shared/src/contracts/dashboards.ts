/**
 * API contracts for the dashboards module (request/response zod schemas + inferred types).
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 *
 * Dashboards hold an ordered list of widgets on a 12-column grid. Widget *data* comes from the
 * analytics endpoints (issue counts, throughput, overview) or from other modules' lists
 * (my issues → issues list with assigneeId=me, recent activity → activity feed, project
 * progress → project detail), always evaluated with the *viewer's* permissions.
 */
import { z } from 'zod';
import { WORKFLOW_STATE_TYPES } from '../domain/constants';
import {
  csv,
  isoDateTime,
  lineText,
  nameSchema,
  pageInfoSchema,
  paginationQuery,
  userSummarySchema,
  uuidSchema,
} from './common';

export const DASHBOARD_WIDGET_TYPES = [
  'issue_count',
  'throughput',
  'project_progress',
  'my_issues',
  'recent_activity',
] as const;
export type DashboardWidgetType = (typeof DASHBOARD_WIDGET_TYPES)[number];

export const ISSUE_ANALYTICS_GROUP_BY = [
  'state',
  'stateType',
  'assignee',
  'priority',
  'team',
  'label',
  'project',
] as const;
export type IssueAnalyticsGroupBy = (typeof ISSUE_ANALYTICS_GROUP_BY)[number];

export const DASHBOARD_GRID_COLUMNS = 12;
export const DASHBOARD_WIDGETS_MAX = 30;
export const THROUGHPUT_WEEKS_MAX = 52;

/** 'me' = the viewer, 'none' = unassigned. */
export const assigneeFilterSchema = z.union([z.literal('me'), z.literal('none'), uuidSchema]);
const prioritySchema = z.number().int().min(0).max(4);
const stateTypeSchema = z.enum(WORKFLOW_STATE_TYPES);
const unique = <T>(values: readonly T[]) => new Set(values).size === values.length;

// ---------------------------------------------------------------------------------- widgets

export const widgetLayoutSchema = z
  .object({
    x: z
      .number()
      .int()
      .min(0)
      .max(DASHBOARD_GRID_COLUMNS - 1),
    y: z.number().int().min(0).max(999),
    w: z.number().int().min(1).max(DASHBOARD_GRID_COLUMNS),
    h: z.number().int().min(1).max(24),
  })
  .strict()
  .refine((l) => l.x + l.w <= DASHBOARD_GRID_COLUMNS, {
    message: `Widget must fit in the ${DASHBOARD_GRID_COLUMNS}-column grid`,
    path: ['w'],
  });
export type WidgetLayout = z.infer<typeof widgetLayoutSchema>;

/** Filters shared by the issue_count widget and GET …/analytics/issues. */
export const issueAnalyticsFiltersSchema = z
  .object({
    teamId: uuidSchema.optional(),
    projectId: uuidSchema.optional(),
    stateTypes: z.array(stateTypeSchema).max(WORKFLOW_STATE_TYPES.length).refine(unique).optional(),
    priorities: z.array(prioritySchema).max(5).refine(unique).optional(),
    assigneeId: assigneeFilterSchema.optional(),
    labelIds: z.array(uuidSchema).max(20).refine(unique).optional(),
  })
  .strict();
export type IssueAnalyticsFilters = z.infer<typeof issueAnalyticsFiltersSchema>;

const widgetConfigs = {
  issue_count: z
    .object({
      filters: issueAnalyticsFiltersSchema.prefault({}),
      /** null = a single total. */
      groupBy: z.enum(ISSUE_ANALYTICS_GROUP_BY).nullable().default(null),
      display: z.enum(['number', 'bar', 'pie']).default('number'),
    })
    .strict(),
  throughput: z
    .object({
      weeks: z.number().int().min(1).max(THROUGHPUT_WEEKS_MAX).default(12),
      teamId: uuidSchema.optional(),
    })
    .strict(),
  project_progress: z
    .object({ projectIds: z.array(uuidSchema).min(1).max(20).refine(unique) })
    .strict(),
  my_issues: z
    .object({
      stateTypes: z
        .array(stateTypeSchema)
        .max(WORKFLOW_STATE_TYPES.length)
        .refine(unique)
        .default(['backlog', 'unstarted', 'started']),
      limit: z.number().int().min(1).max(50).default(10),
    })
    .strict(),
  recent_activity: z
    .object({
      teamId: uuidSchema.optional(),
      projectId: uuidSchema.optional(),
      limit: z.number().int().min(1).max(50).default(20),
    })
    .strict(),
} as const;

const widgetIdSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{1,64}$/, 'Widget ids are 1-64 letters, digits, "_" or "-"');

function widgetVariants<I extends z.ZodType>(id: I) {
  const base = { id, title: lineText(120).nullable().optional(), layout: widgetLayoutSchema };
  return z.discriminatedUnion('type', [
    z
      .object({
        ...base,
        type: z.literal('issue_count'),
        config: widgetConfigs.issue_count.prefault({}),
      })
      .strict(),
    z
      .object({
        ...base,
        type: z.literal('throughput'),
        config: widgetConfigs.throughput.prefault({}),
      })
      .strict(),
    z
      .object({
        ...base,
        type: z.literal('project_progress'),
        config: widgetConfigs.project_progress,
      })
      .strict(),
    z
      .object({
        ...base,
        type: z.literal('my_issues'),
        config: widgetConfigs.my_issues.prefault({}),
      })
      .strict(),
    z
      .object({
        ...base,
        type: z.literal('recent_activity'),
        config: widgetConfigs.recent_activity.prefault({}),
      })
      .strict(),
  ]);
}

/** Widget as sent by clients: `id` is optional (the server assigns one). */
export const widgetInputSchema = widgetVariants(widgetIdSchema.optional());
export type WidgetInput = z.input<typeof widgetInputSchema>;
export type ParsedWidgetInput = z.output<typeof widgetInputSchema>;

/** Widget as stored and returned. */
export const widgetSchema = widgetVariants(widgetIdSchema);
export type Widget = z.output<typeof widgetSchema>;

const widgetsInput = z
  .array(widgetInputSchema)
  .max(DASHBOARD_WIDGETS_MAX)
  .refine(
    (widgets) => unique(widgets.map((w) => w.id).filter((id) => id !== undefined)),
    'Widget ids must be unique',
  );

// ------------------------------------------------------------------------------- dashboards

export const dashboardParams = z.object({ orgId: uuidSchema, dashboardId: uuidSchema });

export const createDashboardBody = z
  .object({
    name: nameSchema,
    description: lineText(500).nullable().optional(),
    shared: z.boolean().default(false),
    widgets: widgetsInput.default([]),
  })
  .strict();

export const updateDashboardBody = z
  .object({
    name: nameSchema.optional(),
    description: lineText(500).nullable().optional(),
    shared: z.boolean().optional(),
    /** Replaces the whole widget list (layout edits send the full list). */
    widgets: widgetsInput.optional(),
    /**
     * Optimistic concurrency: the `updatedAt` the client last saw. A mismatch → 409
     * version_conflict with the current dashboard in `details.current`.
     */
    expectedUpdatedAt: z.iso.datetime({ offset: true }).optional(),
  })
  .strict()
  .refine(
    (b) =>
      b.name !== undefined ||
      b.description !== undefined ||
      b.shared !== undefined ||
      b.widgets !== undefined,
    'Provide at least one field to update',
  );

export const listDashboardsQuery = paginationQuery.extend({
  /** mine = owned by the caller, shared = shared by others, all = both. */
  scope: z.enum(['all', 'mine', 'shared']).default('all'),
});

export const dashboardSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string().nullable(),
  shared: z.boolean(),
  isOwner: z.boolean(),
  owner: userSummarySchema.nullable(),
  widgets: z.array(widgetSchema),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type Dashboard = z.infer<typeof dashboardSchema>;

export const dashboardResponse = z.object({ data: dashboardSchema });
export const dashboardPage = z.object({
  data: z.array(dashboardSchema),
  pageInfo: pageInfoSchema,
});

// -------------------------------------------------------------------------------- analytics

export const issueAnalyticsQuery = z.object({
  groupBy: z.enum(ISSUE_ANALYTICS_GROUP_BY),
  teamId: uuidSchema.optional(),
  projectId: uuidSchema.optional(),
  stateTypes: csv(stateTypeSchema, WORKFLOW_STATE_TYPES.length).optional(),
  priorities: csv(
    z
      .string()
      .regex(/^[0-4]$/, 'Priorities are 0 (none) to 4 (low)')
      .transform(Number),
    5,
  ).optional(),
  assigneeId: assigneeFilterSchema.optional(),
  labelIds: csv(uuidSchema, 20).optional(),
});

export const issueAnalyticsGroupSchema = z.object({
  /** Group key (state/user/team/label/project id, state type, or priority as a string); null = "none". */
  key: z.string().nullable(),
  label: z.string(),
  count: z.number().int().min(0),
  color: z.string().nullable(),
});

export const issueAnalyticsResponse = z.object({
  data: z.object({
    groupBy: z.enum(ISSUE_ANALYTICS_GROUP_BY),
    /** Distinct matching issues (an issue with two labels counts once here, twice in groups). */
    total: z.number().int().min(0),
    groups: z.array(issueAnalyticsGroupSchema),
  }),
});
export type IssueAnalytics = z.infer<typeof issueAnalyticsResponse>['data'];

export const throughputQuery = z.object({
  weeks: z.coerce.number().int().min(1).max(THROUGHPUT_WEEKS_MAX).default(12),
  teamId: uuidSchema.optional(),
  projectId: uuidSchema.optional(),
});

export const throughputResponse = z.object({
  data: z.object({
    weeks: z.array(
      z.object({
        /** Monday of the ISO week (UTC), YYYY-MM-DD. */
        weekStart: z.string(),
        /** ISO week label, e.g. "2026-W40". */
        isoWeek: z.string(),
        created: z.number().int().min(0),
        completed: z.number().int().min(0),
      }),
    ),
    totals: z.object({ created: z.number().int().min(0), completed: z.number().int().min(0) }),
  }),
});
export type Throughput = z.infer<typeof throughputResponse>['data'];

export const overviewQuery = z.object({
  teamId: uuidSchema.optional(),
  projectId: uuidSchema.optional(),
  assigneeId: assigneeFilterSchema.optional(),
});

export const overviewResponse = z.object({
  data: z.object({
    /** Non-archived issues in backlog / unstarted / started states. */
    openIssues: z.number().int().min(0),
    /** Open issues due from today through Sunday of the current ISO week (viewer's timezone). */
    dueThisWeek: z.number().int().min(0),
    /** Open issues whose due date is before today (viewer's timezone). */
    overdue: z.number().int().min(0),
    completedLast7Days: z.number().int().min(0),
    timeZone: z.string(),
    today: z.string(),
    weekStart: z.string(),
    weekEnd: z.string(),
  }),
});
export type Overview = z.infer<typeof overviewResponse>['data'];
