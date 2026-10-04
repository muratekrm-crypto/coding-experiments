import { and, desc, eq, inArray, or, sql, type SQL } from 'drizzle-orm';
import type { ActorType } from '@nexus/shared';
import type { activityContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import type { AppContext } from '../../context';
import {
  authorize,
  loadDocument,
  loadIssue,
  loadProject,
  readableProjectCondition,
  readableSpaceIds,
  readableTeamIds,
} from '../../authz/resources';
import type { OrgContext } from '../../http/route';
import { afterTimeCursor, cursorKeyOf, decodeTimeCursor, timePage } from './keyset';

type Activity = activityContract.Activity;
type EntityActivityQuery = activityContract.EntityActivityQuery;
type RecentActivityQuery = activityContract.RecentActivityQuery;
type Page = { data: Activity[]; pageInfo: { nextCursor: string | null; hasMore: boolean } };

const a = schema.activities;

/** Documents (and database pages, which are documents) in readable spaces. */
function documentReadable(org: OrgContext, spaces: readonly string[]): SQL {
  if (spaces.length === 0) return sql`false`;
  return sql`EXISTS (SELECT 1 FROM ${schema.documents} d WHERE d.id = ${a.entityId} AND d.organization_id = ${org.id}::uuid AND d.space_id IN (${sql.join(
    spaces.map((id) => sql`${id}::uuid`),
    sql`, `,
  )}))`;
}

/** The project referenced by `column` is readable by the caller (mirrors canReadProject). */
function projectReadable(
  org: OrgContext,
  teams: readonly string[],
  column: typeof a.entityId | typeof a.projectId,
): SQL {
  return sql`EXISTS (SELECT 1 FROM ${schema.projects} WHERE ${schema.projects.id} = ${column} AND ${schema.projects.organizationId} = ${org.id}::uuid AND ${readableProjectCondition(org, teams)})`;
}

/**
 * Visibility of a single activity row, by entity type. Unknown entity types are hidden: a new
 * producer must be added here deliberately rather than leaking by default.
 */
function visibleActivity(
  org: OrgContext,
  teams: readonly string[],
  spaces: readonly string[],
): SQL {
  return or(
    and(eq(a.entityType, 'issue'), inArray(a.teamId, [...teams])),
    and(eq(a.entityType, 'team'), inArray(a.entityId, [...teams])),
    and(eq(a.entityType, 'project'), projectReadable(org, teams, a.entityId)),
    and(eq(a.entityType, 'milestone'), projectReadable(org, teams, a.projectId)),
    and(inArray(a.entityType, ['document', 'database']), documentReadable(org, spaces)),
  )!;
}

async function selectPage(
  ctx: AppContext,
  org: OrgContext,
  condition: SQL | undefined,
  query: { cursor?: string; limit: number },
): Promise<Page> {
  const cursor = decodeTimeCursor(query.cursor);
  const rows = await ctx.db
    .select({
      activity: a,
      cursorAt: cursorKeyOf(a.createdAt),
      actorName: schema.users.name,
      actorAvatarUrl: schema.users.avatarUrl,
    })
    .from(a)
    .leftJoin(schema.users, eq(schema.users.id, a.actorId))
    .where(
      and(
        eq(a.organizationId, org.id),
        condition,
        afterTimeCursor(a.createdAt, a.id, cursor, 'desc'),
      ),
    )
    .orderBy(desc(a.createdAt), desc(a.id))
    .limit(query.limit + 1);
  return timePage(
    rows.map((r) => ({ ...r, id: r.activity.id })),
    query.limit,
    (r): Activity => ({
      id: r.activity.id,
      entityType: r.activity.entityType,
      entityId: r.activity.entityId,
      action: r.activity.action,
      changes: r.activity.changes,
      actorType: r.activity.actorType as ActorType,
      actor:
        r.activity.actorId && r.actorName !== null
          ? { id: r.activity.actorId, name: r.actorName, avatarUrl: r.actorAvatarUrl }
          : null,
      projectId: r.activity.projectId,
      teamId: r.activity.teamId,
      createdAt: r.activity.createdAt.toISOString(),
    }),
  );
}

/** History of one issue / document / project (newest first). */
export async function listEntityActivity(
  ctx: AppContext,
  org: OrgContext,
  query: EntityActivityQuery,
): Promise<Page> {
  switch (query.entityType) {
    case 'issue': {
      const { issue, resource } = await loadIssue(ctx.db, org, query.entityId);
      authorize(org, 'read', resource, 'Issue');
      return selectPage(ctx, org, and(eq(a.entityType, 'issue'), eq(a.entityId, issue.id)), query);
    }
    case 'document': {
      const { document, resource } = await loadDocument(ctx.db, org, query.entityId);
      authorize(org, 'read', resource, 'Document');
      return selectPage(
        ctx,
        org,
        and(eq(a.entityType, 'document'), eq(a.entityId, document.id)),
        query,
      );
    }
    case 'project': {
      const { project, resource } = await loadProject(ctx.db, org, query.entityId);
      authorize(org, 'read', resource, 'Project');
      const [teams, spaces] = await Promise.all([
        readableTeamIds(ctx.db, org),
        readableSpaceIds(ctx.db, org),
      ]);
      // The project's own history plus what happened to its issues / milestones / documents,
      // each filtered by the caller's access to that item.
      return selectPage(
        ctx,
        org,
        or(
          and(eq(a.entityType, 'project'), eq(a.entityId, project.id)),
          and(eq(a.projectId, project.id), visibleActivity(org, teams, spaces)),
        ),
        query,
      );
    }
  }
}

/** Organization feed limited to what the caller can read (newest first). */
export async function listRecentActivity(
  ctx: AppContext,
  org: OrgContext,
  query: RecentActivityQuery,
): Promise<Page> {
  authorize(org, 'read', { kind: 'organization' }, 'Organization');
  const [teams, spaces] = await Promise.all([
    readableTeamIds(ctx.db, org),
    readableSpaceIds(ctx.db, org),
  ]);
  return selectPage(ctx, org, visibleActivity(org, teams, spaces), query);
}
