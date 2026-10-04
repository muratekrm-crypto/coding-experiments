import { and, asc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { projectsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import type { AppContext } from '../../context';
import type { OrgContext } from '../../http/route';
import { authorize, readableProjectCondition, readableTeamIds } from '../../authz/resources';
import { iso, toProjectRef } from './common';

type ProjectCalendar = projectsContract.ProjectCalendar;

const { CALENDAR_MAX_PROJECTS } = projectsContract;
const p = schema.projects;
const m = schema.milestones;

/**
 * Readable, non-archived projects on the calendar between `from` and `to` (inclusive).
 *
 * All comparisons are between Postgres `date` values and `YYYY-MM-DD` literals cast to `date`:
 * calendar dates never go through timestamps, so no time zone can shift them by a day.
 * A project with only one of start/target is treated as a one-day span on that date.
 */
export async function projectCalendar(
  ctx: AppContext,
  org: OrgContext,
  query: { from: string; to: string },
): Promise<ProjectCalendar> {
  // Per-project visibility is applied in SQL; this checks org access and API key read scope.
  authorize(org, 'read', { kind: 'organization' }, 'Organization');
  const readable = await readableTeamIds(ctx.db, org);
  const from = sql`${query.from}::date`;
  const to = sql`${query.to}::date`;
  const spanStart = sql`coalesce(${p.startDate}, ${p.targetDate})`;
  const spanEnd = sql`coalesce(${p.targetDate}, ${p.startDate})`;
  const rows = await ctx.db
    .select({
      id: p.id,
      name: p.name,
      icon: p.icon,
      color: p.color,
      status: p.status,
      archivedAt: p.archivedAt,
      health: p.health,
      leadId: p.leadId,
      startDate: p.startDate,
      targetDate: p.targetDate,
    })
    .from(p)
    .where(
      and(
        eq(p.organizationId, org.id),
        isNull(p.archivedAt),
        readableProjectCondition(org, readable),
        or(
          sql`(${spanStart} <= ${to} AND ${spanEnd} >= ${from})`,
          sql`EXISTS (SELECT 1 FROM ${m} ms WHERE ms.project_id = ${p.id} AND ms.organization_id = ${org.id}::uuid AND ms.target_date BETWEEN ${from} AND ${to})`,
        ),
      ),
    )
    .orderBy(sql`${spanStart} ASC NULLS LAST`, sql`lower(${p.name})`, asc(p.id))
    .limit(CALENDAR_MAX_PROJECTS + 1);
  const truncated = rows.length > CALENDAR_MAX_PROJECTS;
  const page = rows.slice(0, CALENDAR_MAX_PROJECTS);
  const milestones =
    page.length === 0
      ? []
      : await ctx.db
          .select({
            id: m.id,
            projectId: m.projectId,
            name: m.name,
            targetDate: m.targetDate,
            completedAt: m.completedAt,
          })
          .from(m)
          .where(
            and(
              eq(m.organizationId, org.id),
              inArray(
                m.projectId,
                page.map((r) => r.id),
              ),
              sql`${m.targetDate} BETWEEN ${from} AND ${to}`,
            ),
          )
          .orderBy(asc(m.targetDate), asc(m.position), asc(m.id));
  const byProject = new Map<string, ProjectCalendar['data'][number]['milestones']>();
  for (const ms of milestones) {
    const list = byProject.get(ms.projectId) ?? [];
    list.push({
      id: ms.id,
      name: ms.name,
      targetDate: ms.targetDate!,
      completedAt: iso(ms.completedAt),
    });
    byProject.set(ms.projectId, list);
  }
  return {
    data: page.map((r) => ({
      project: {
        ...toProjectRef(r),
        health: r.health,
        leadId: r.leadId,
        startDate: r.startDate,
        targetDate: r.targetDate,
      },
      milestones: byProject.get(r.id) ?? [],
    })),
    truncated,
  };
}
