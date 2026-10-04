import { Prisma } from '@nexus/db';
import { todayInTimeZone, addDays, WORKFLOW_STATE_TYPES } from '@nexus/shared';
import {
  widgetSchema,
  type DashboardDto,
  type Widget,
  type WidgetDataQuery,
} from '@nexus/shared/schemas';
import { z } from 'zod';
import { accessibleTeamIds, assertCan, canDo } from '../authz.js';
import type { OrgContext } from '../context.js';
import type { CoreDeps } from '../deps.js';
import { NotFoundError, ValidationError } from '../errors.js';
import {
  asJson,
  iso,
  issueSummary,
  ISSUE_SUMMARY_SELECT,
  userSummary,
  USER_SUMMARY_SELECT,
} from '../presenters.js';
import { loadProject, progressFor } from './projects.js';

/*
 * Dashboards are personal or shared grids of widgets. Widget data is computed on read
 * with aggregate queries scoped to the teams the *viewer* can access, so a shared
 * dashboard shows each viewer only what they may see.
 */

const DASHBOARD_SELECT = {
  id: true,
  name: true,
  shared: true,
  ownerId: true,
  widgets: true,
  createdAt: true,
  updatedAt: true,
} as const;
type DashboardRow = Prisma.DashboardGetPayload<{ select: typeof DASHBOARD_SELECT }>;

function dashboardDto(d: DashboardRow): DashboardDto {
  const widgets = z.array(widgetSchema).safeParse(d.widgets ?? []);
  return {
    id: d.id,
    name: d.name,
    shared: d.shared,
    ownerId: d.ownerId,
    widgets: widgets.success ? widgets.data : [],
    createdAt: iso(d.createdAt),
    updatedAt: iso(d.updatedAt),
  };
}

function ref(d: { ownerId: string; shared: boolean }) {
  return { ownerId: d.ownerId, shared: d.shared };
}

function assertUniqueWidgetIds(widgets: readonly Widget[]): void {
  const ids = new Set<string>();
  for (const [i, w] of widgets.entries()) {
    if (ids.has(w.id))
      throw new ValidationError('Widget ids must be unique', [
        { path: ['widgets', i, 'id'], message: 'Duplicate widget id' },
      ]);
    ids.add(w.id);
  }
}

export async function listDashboards(deps: CoreDeps, ctx: OrgContext): Promise<DashboardDto[]> {
  const rows = await deps.db.dashboard.findMany({
    where: { organizationId: ctx.orgId, OR: [{ ownerId: ctx.principal.userId }, { shared: true }] },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    take: 200,
    select: DASHBOARD_SELECT,
  });
  return rows
    .filter((d) => canDo(ctx.principal, 'read', { kind: 'dashboard', dashboard: ref(d) }))
    .map(dashboardDto);
}

async function loadDashboard(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  action: 'read' | 'update' | 'delete',
): Promise<DashboardRow> {
  const row = await deps.db.dashboard.findFirst({
    where: { id, organizationId: ctx.orgId },
    select: DASHBOARD_SELECT,
  });
  if (!row) throw new NotFoundError('Dashboard');
  assertCan(ctx.principal, action, { kind: 'dashboard', dashboard: ref(row) }, 'Dashboard');
  return row;
}

export async function getDashboard(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<DashboardDto> {
  return dashboardDto(await loadDashboard(deps, ctx, id, 'read'));
}

export async function createDashboard(
  deps: CoreDeps,
  ctx: OrgContext,
  input: { name: string; shared: boolean; widgets: Widget[] },
): Promise<DashboardDto> {
  assertCan(ctx.principal, 'create', { kind: 'dashboard', shared: input.shared }, 'Dashboard');
  assertUniqueWidgetIds(input.widgets);
  const count = await deps.db.dashboard.count({
    where: { organizationId: ctx.orgId, ownerId: ctx.principal.userId },
  });
  if (count >= 50) throw ValidationError.field('name', 'You can have at most 50 dashboards');
  const row = await deps.db.dashboard.create({
    data: {
      organizationId: ctx.orgId,
      ownerId: ctx.principal.userId,
      name: input.name,
      shared: input.shared,
      widgets: asJson(input.widgets),
    },
    select: DASHBOARD_SELECT,
  });
  return dashboardDto(row);
}

export async function updateDashboard(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  input: {
    name?: string | undefined;
    shared?: boolean | undefined;
    widgets?: Widget[] | undefined;
  },
): Promise<DashboardDto> {
  const current = await loadDashboard(deps, ctx, id, 'update');
  if (input.shared === true && !current.shared)
    assertCan(ctx.principal, 'create', { kind: 'dashboard', shared: true }, 'Dashboard');
  if (input.widgets) assertUniqueWidgetIds(input.widgets);
  const row = await deps.db.dashboard.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.shared !== undefined ? { shared: input.shared } : {}),
      ...(input.widgets !== undefined ? { widgets: asJson(input.widgets) } : {}),
    },
    select: DASHBOARD_SELECT,
  });
  return dashboardDto(row);
}

export async function deleteDashboard(deps: CoreDeps, ctx: OrgContext, id: string): Promise<void> {
  await loadDashboard(deps, ctx, id, 'delete');
  await deps.db.dashboard.delete({ where: { id } });
}

// ---------------------------------------------------------------------------
// Widget data
// ---------------------------------------------------------------------------

interface Scope {
  teamIds: string[];
  projectId: string | null;
}

/** Resolves the issue scope for a widget: accessible teams ∩ requested team/project. */
async function widgetScope(
  deps: CoreDeps,
  ctx: OrgContext,
  q: { teamId?: string | undefined; projectId?: string | undefined },
): Promise<Scope> {
  const accessible = await accessibleTeamIds(deps.db, ctx.principal);
  let teamIds = accessible;
  if (q.teamId) {
    if (!accessible.includes(q.teamId)) throw new NotFoundError('Team');
    teamIds = [q.teamId];
  }
  if (q.projectId) await loadProject(deps, ctx, q.projectId);
  return { teamIds, projectId: q.projectId ?? null };
}

function scopeSql(orgId: string, s: Scope): Prisma.Sql {
  return Prisma.sql`i.organization_id = ${orgId}::uuid AND i.deleted_at IS NULL AND i.team_id = ANY (${s.teamIds}::uuid[])
    ${s.projectId ? Prisma.sql`AND i.project_id = ${s.projectId}::uuid` : Prisma.empty}`;
}

const OPEN_TYPES = ['BACKLOG', 'UNSTARTED', 'STARTED'];

export type WidgetData =
  | { type: 'issues_by_state'; buckets: { key: string; count: number }[] }
  | {
      type: 'issues_by_assignee';
      buckets: {
        user: { id: string; name: string; avatarUrl: string | null } | null;
        count: number;
      }[];
    }
  | { type: 'issues_by_priority'; buckets: { priority: number; count: number }[] }
  | {
      type: 'created_vs_completed';
      timezone: string;
      series: { date: string; created: number; completed: number }[];
    }
  | { type: 'my_issues'; issues: ReturnType<typeof issueSummary>[] }
  | {
      type: 'project_progress';
      projects: {
        id: string;
        name: string;
        status: string;
        percent: number;
        completed: number;
        total: number;
      }[];
    }
  | {
      type: 'recent_activity';
      items: {
        id: string;
        action: string;
        entityId: string;
        identifier: string | null;
        title: string | null;
        actor: { id: string; name: string; avatarUrl: string | null } | null;
        createdAt: string;
      }[];
    };

export async function widgetData(
  deps: CoreDeps,
  ctx: OrgContext,
  q: WidgetDataQuery,
): Promise<WidgetData> {
  const scope = await widgetScope(deps, ctx, q);
  const where = scopeSql(ctx.orgId, scope);
  switch (q.type) {
    case 'issues_by_state': {
      const rows = await deps.db.$queryRaw<{ type: string; n: number }[]>(Prisma.sql`
        SELECT ws.type::text AS type, count(*)::int AS n
          FROM issues i JOIN workflow_states ws ON ws.organization_id = i.organization_id AND ws.id = i.state_id
         WHERE ${where} AND i.archived_at IS NULL
         GROUP BY ws.type`);
      const counts = new Map(rows.map((r) => [r.type, r.n]));
      return {
        type: q.type,
        buckets: WORKFLOW_STATE_TYPES.map((t) => ({ key: t, count: counts.get(t) ?? 0 })),
      };
    }
    case 'issues_by_priority': {
      const rows = await deps.db.$queryRaw<{ priority: number; n: number }[]>(Prisma.sql`
        SELECT i.priority, count(*)::int AS n
          FROM issues i JOIN workflow_states ws ON ws.organization_id = i.organization_id AND ws.id = i.state_id
         WHERE ${where} AND i.archived_at IS NULL AND ws.type::text = ANY (${OPEN_TYPES}::text[])
         GROUP BY i.priority`);
      const counts = new Map(rows.map((r) => [r.priority, r.n]));
      return {
        type: q.type,
        buckets: [1, 2, 3, 4, 0].map((p) => ({ priority: p, count: counts.get(p) ?? 0 })),
      };
    }
    case 'issues_by_assignee': {
      const rows = await deps.db.$queryRaw<{ assignee_id: string | null; n: number }[]>(Prisma.sql`
        SELECT i.assignee_id, count(*)::int AS n
          FROM issues i JOIN workflow_states ws ON ws.organization_id = i.organization_id AND ws.id = i.state_id
         WHERE ${where} AND i.archived_at IS NULL AND ws.type::text = ANY (${OPEN_TYPES}::text[])
         GROUP BY i.assignee_id ORDER BY n DESC LIMIT 15`);
      const ids = rows.map((r) => r.assignee_id).filter((v): v is string => v !== null);
      const users = ids.length
        ? await deps.db.user.findMany({ where: { id: { in: ids } }, select: USER_SUMMARY_SELECT })
        : [];
      const byId = new Map(users.map((u) => [u.id, u]));
      return {
        type: q.type,
        buckets: rows.map((r) => ({
          user: r.assignee_id ? userSummary(byId.get(r.assignee_id)) : null,
          count: r.n,
        })),
      };
    }
    case 'created_vs_completed': {
      const end = todayInTimeZone(q.timezone, deps.now());
      const start = addDays(end, -(q.days - 1));
      // Days are bucketed in the viewer's time zone; generate_series fills empty days.
      const rows = await deps.db.$queryRaw<
        { day: string; created: number; completed: number }[]
      >(Prisma.sql`
        WITH days AS (
          SELECT d::date AS day FROM generate_series(${start}::date, ${end}::date, interval '1 day') d
        ), created AS (
          SELECT (i.created_at AT TIME ZONE ${q.timezone})::date AS day, count(*)::int AS n
            FROM issues i WHERE ${where} AND i.created_at >= (${start}::date - 1)
           GROUP BY 1
        ), completed AS (
          SELECT (i.completed_at AT TIME ZONE ${q.timezone})::date AS day, count(*)::int AS n
            FROM issues i WHERE ${where} AND i.completed_at IS NOT NULL AND i.completed_at >= (${start}::date - 1)
           GROUP BY 1
        )
        SELECT to_char(days.day, 'YYYY-MM-DD') AS day, coalesce(created.n, 0) AS created, coalesce(completed.n, 0) AS completed
          FROM days LEFT JOIN created ON created.day = days.day LEFT JOIN completed ON completed.day = days.day
         ORDER BY days.day`);
      return {
        type: q.type,
        timezone: q.timezone,
        series: rows.map((r) => ({ date: r.day, created: r.created, completed: r.completed })),
      };
    }
    case 'my_issues': {
      const rows = await deps.db.issue.findMany({
        where: {
          organizationId: ctx.orgId,
          deletedAt: null,
          archivedAt: null,
          assigneeId: ctx.principal.userId,
          teamId: { in: scope.teamIds },
          ...(scope.projectId ? { projectId: scope.projectId } : {}),
          state: { type: { in: ['BACKLOG', 'UNSTARTED', 'STARTED'] } },
        },
        orderBy: [
          { priorityRank: 'asc' },
          { dueDate: { sort: 'asc', nulls: 'last' } },
          { id: 'asc' },
        ],
        take: 15,
        select: ISSUE_SUMMARY_SELECT,
      });
      return { type: q.type, issues: rows.map(issueSummary) };
    }
    case 'project_progress': {
      const projects = await deps.db.project.findMany({
        where: {
          organizationId: ctx.orgId,
          deletedAt: null,
          archivedAt: null,
          ...(scope.projectId
            ? { id: scope.projectId }
            : { status: { in: ['PLANNED', 'IN_PROGRESS'] } }),
          OR: [
            { teams: { some: { teamId: { in: scope.teamIds } } } },
            { leadId: ctx.principal.userId },
            { members: { some: { userId: ctx.principal.userId } } },
            ...(ctx.principal.role !== 'GUEST' ? [{ teams: { none: {} } }] : []),
          ],
        },
        orderBy: [{ targetDate: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }],
        take: 12,
        select: { id: true, name: true, status: true },
      });
      const progress = await progressFor(
        deps.db,
        ctx.orgId,
        projects.map((p) => p.id),
      );
      return {
        type: q.type,
        projects: projects.map((p) => {
          const pr = progress.get(p.id);
          return {
            id: p.id,
            name: p.name,
            status: p.status,
            percent: pr?.percent ?? 0,
            completed: pr?.completed ?? 0,
            total: pr?.total ?? 0,
          };
        }),
      };
    }
    case 'recent_activity': {
      const rows = await deps.db.$queryRaw<
        {
          id: string;
          action: string;
          entity_id: string;
          actor_id: string | null;
          created_at: Date;
          number: number;
          key: string;
          title: string;
        }[]
      >(Prisma.sql`
        SELECT a.id, a.action, a.entity_id, a.actor_id, a.created_at, i.number, t.key, i.title
          FROM activities a
          JOIN issues i ON i.id = a.entity_id
          JOIN teams t ON t.organization_id = i.organization_id AND t.id = i.team_id
         WHERE a.organization_id = ${ctx.orgId}::uuid AND a.entity_type = 'issue' AND ${where}
           AND a.created_at > now() - make_interval(days => ${q.days})
         ORDER BY a.created_at DESC, a.id DESC
         LIMIT 25`);
      const actorIds = [
        ...new Set(rows.map((r) => r.actor_id).filter((v): v is string => v !== null)),
      ];
      const users = actorIds.length
        ? await deps.db.user.findMany({
            where: { id: { in: actorIds } },
            select: USER_SUMMARY_SELECT,
          })
        : [];
      const byId = new Map(users.map((u) => [u.id, u]));
      return {
        type: q.type,
        items: rows.map((r) => ({
          id: r.id,
          action: r.action,
          entityId: r.entity_id,
          identifier: `${r.key}-${r.number}`,
          title: r.title,
          actor: userSummary(r.actor_id ? byId.get(r.actor_id) : null),
          createdAt: iso(r.created_at),
        })),
      };
    }
  }
}
