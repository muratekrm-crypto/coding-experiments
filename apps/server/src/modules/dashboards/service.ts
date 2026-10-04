import { and, asc, eq, gt, ne, or, sql, type SQL } from 'drizzle-orm';
import { decodeCursor, encodeCursor } from '@nexus/shared';
import { formatRoom } from '@nexus/shared/realtime';
import { dashboardsContract } from '@nexus/shared/contracts';
import { schema, uuidv7, type Executor } from '@nexus/db';
import type { DashboardWidget } from '@nexus/db/schema';
import { inTransaction, type AppContext } from '../../context';
import { allowed, authorize } from '../../authz/resources';
import { ConflictError, NotFoundError } from '../../lib/errors';
import type { OrgContext } from '../../http/route';
import type { EventActor } from '../../events/outbox';
import { assertReadableRefs, type ReferencedIds } from './refs';

type Dashboard = dashboardsContract.Dashboard;
type Widget = dashboardsContract.Widget;
type WidgetInput = dashboardsContract.ParsedWidgetInput;
type DashboardRow = typeof schema.dashboards.$inferSelect;

const d = schema.dashboards;
const u = schema.users;

/**
 * Dashboards: personal by default, optionally shared with the organization (readable by every
 * non-guest member; editable by the owner and by org admins — policy kind 'dashboard').
 * Widgets store configuration only; their data is computed per viewer by the analytics
 * endpoints, so a shared dashboard never exposes more than the viewer could read anyway.
 */

function resourceOf(row: Pick<DashboardRow, 'ownerId' | 'shared'>, org: OrgContext) {
  return {
    kind: 'dashboard' as const,
    isOwner: row.ownerId === org.subject.userId,
    shared: row.shared,
  };
}

/** Stored widgets are re-validated on the way out; anything no longer valid is dropped. */
function widgetsOf(row: Pick<DashboardRow, 'widgets'>): Widget[] {
  const out: Widget[] = [];
  for (const w of row.widgets ?? []) {
    const parsed = dashboardsContract.widgetSchema.safeParse(w);
    if (parsed.success) out.push(parsed.data);
  }
  return out;
}

function toDto(
  row: DashboardRow,
  owner: { id: string; name: string; avatarUrl: string | null } | null,
  org: OrgContext,
): Dashboard {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    shared: row.shared,
    isOwner: row.ownerId === org.subject.userId,
    owner,
    widgets: widgetsOf(row),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const ownerColumns = { id: u.id, name: u.name, avatarUrl: u.avatarUrl };

async function withOwner(db: Executor, row: DashboardRow, org: OrgContext): Promise<Dashboard> {
  const [owner] = await db.select(ownerColumns).from(u).where(eq(u.id, row.ownerId)).limit(1);
  return toDto(row, owner ?? null, org);
}

/** Assign ids to new widgets (stable ids are kept so clients can diff layouts). */
function normalizeWidgets(input: readonly WidgetInput[]): DashboardWidget[] {
  return input.map((w) => ({
    id: w.id ?? `w_${uuidv7().replace(/-/g, '')}`,
    type: w.type,
    ...(w.title ? { title: w.title } : {}),
    config: w.config,
    layout: w.layout,
  }));
}

/** Every team / project / label / user id a widget configuration refers to. */
export function widgetRefs(widgets: readonly WidgetInput[]): ReferencedIds {
  const teamIds: string[] = [];
  const projectIds: string[] = [];
  const labelIds: string[] = [];
  const userIds: string[] = [];
  for (const w of widgets) {
    switch (w.type) {
      case 'issue_count': {
        const f = w.config.filters;
        if (f.teamId) teamIds.push(f.teamId);
        if (f.projectId) projectIds.push(f.projectId);
        labelIds.push(...(f.labelIds ?? []));
        if (f.assigneeId && f.assigneeId !== 'me' && f.assigneeId !== 'none')
          userIds.push(f.assigneeId);
        break;
      }
      case 'throughput':
        if (w.config.teamId) teamIds.push(w.config.teamId);
        break;
      case 'project_progress':
        projectIds.push(...w.config.projectIds);
        break;
      case 'recent_activity':
        if (w.config.teamId) teamIds.push(w.config.teamId);
        if (w.config.projectId) projectIds.push(w.config.projectId);
        break;
      case 'my_issues':
        break;
    }
  }
  return { teamIds, projectIds, labelIds, userIds };
}

function publishChange(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  row: Pick<DashboardRow, 'id' | 'ownerId'>,
  type: 'dashboard.created' | 'dashboard.updated' | 'dashboard.deleted',
) {
  // Personal data → the owner's user room only (shared dashboards are re-fetched on open).
  return ctx.realtime.publish([formatRoom('user', row.ownerId)], {
    type,
    orgId: org.id,
    actorId: actor.id,
    data: { id: row.id },
  });
}

async function lockDashboard(tx: Executor, org: OrgContext, id: string): Promise<DashboardRow> {
  const [row] = await tx
    .select()
    .from(d)
    .where(and(eq(d.id, id), eq(d.organizationId, org.id)))
    .for('update')
    .limit(1);
  if (!row) throw new NotFoundError('Dashboard');
  return row;
}

export async function createDashboard(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  input: {
    name: string;
    description?: string | null;
    shared: boolean;
    widgets: WidgetInput[];
  },
): Promise<Dashboard> {
  authorize(org, 'create', { kind: 'dashboard', isOwner: true, shared: input.shared }, 'Dashboard');
  await assertReadableRefs(ctx.db, org, widgetRefs(input.widgets));
  return inTransaction(ctx, async (tx, hooks) => {
    const [row] = await tx
      .insert(d)
      .values({
        organizationId: org.id,
        ownerId: org.subject.userId,
        name: input.name,
        description: input.description ?? null,
        shared: input.shared,
        widgets: normalizeWidgets(input.widgets),
      })
      .returning();
    hooks.afterCommit(() => publishChange(ctx, org, actor, row!, 'dashboard.created'));
    return withOwner(tx, row!, org);
  });
}

export async function getDashboard(
  ctx: AppContext,
  org: OrgContext,
  dashboardId: string,
): Promise<Dashboard> {
  const [row] = await ctx.db
    .select()
    .from(d)
    .where(and(eq(d.id, dashboardId), eq(d.organizationId, org.id)))
    .limit(1);
  if (!row) throw new NotFoundError('Dashboard');
  authorize(org, 'read', resourceOf(row, org), 'Dashboard');
  return withOwner(ctx.db, row, org);
}

export async function listDashboards(
  ctx: AppContext,
  org: OrgContext,
  query: { scope: 'all' | 'mine' | 'shared'; cursor?: string; limit: number },
): Promise<{ data: Dashboard[]; pageInfo: { nextCursor: string | null; hasMore: boolean } }> {
  const me = org.subject.userId;
  // Whether this caller may read dashboards others shared (policy, not a role check here).
  const seesShared = allowed(org, 'read', { kind: 'dashboard', isOwner: false, shared: true });
  const sharedByOthers = seesShared ? and(ne(d.ownerId, me), eq(d.shared, true)) : sql`false`;
  const visibility: SQL | undefined =
    query.scope === 'mine'
      ? eq(d.ownerId, me)
      : query.scope === 'shared'
        ? sharedByOthers
        : or(eq(d.ownerId, me), sharedByOthers);
  const cursor = decodeCursor(query.cursor);
  const sortKey = sql<string>`lower(${d.name})`;
  const rows = await ctx.db
    .select({ dashboard: d, owner: ownerColumns, sortKey })
    .from(d)
    .leftJoin(u, eq(u.id, d.ownerId))
    .where(
      and(
        eq(d.organizationId, org.id),
        visibility,
        cursor && typeof cursor.k === 'string'
          ? or(gt(sortKey, cursor.k), and(eq(sortKey, cursor.k), gt(d.id, cursor.id)))
          : undefined,
      ),
    )
    .orderBy(sortKey, asc(d.id))
    .limit(query.limit + 1);
  const hasMore = rows.length > query.limit;
  const page = rows.slice(0, query.limit);
  const last = page.at(-1);
  return {
    data: page.map((r) => toDto(r.dashboard, r.owner?.id ? r.owner : null, org)),
    pageInfo: {
      hasMore,
      nextCursor: hasMore && last ? encodeCursor({ k: last.sortKey, id: last.dashboard.id }) : null,
    },
  };
}

export async function updateDashboard(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  dashboardId: string,
  input: {
    name?: string;
    description?: string | null;
    shared?: boolean;
    widgets?: WidgetInput[];
    expectedUpdatedAt?: string;
  },
): Promise<Dashboard> {
  if (input.widgets) await assertReadableRefs(ctx.db, org, widgetRefs(input.widgets));
  return inTransaction(ctx, async (tx, hooks) => {
    // Row lock: concurrent layout saves are serialized and the version check is reliable.
    const current = await lockDashboard(tx, org, dashboardId);
    authorize(org, 'update', resourceOf(current, org), 'Dashboard');
    if (
      input.expectedUpdatedAt !== undefined &&
      Date.parse(input.expectedUpdatedAt) !== current.updatedAt.getTime()
    ) {
      throw new ConflictError(
        'The dashboard was changed by someone else; reload and try again',
        'version_conflict',
        { current: await withOwner(tx, current, org) },
      );
    }
    const [row] = await tx
      .update(d)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.shared !== undefined ? { shared: input.shared } : {}),
        ...(input.widgets !== undefined ? { widgets: normalizeWidgets(input.widgets) } : {}),
        // Strictly increasing even when two saves land in the same millisecond.
        updatedAt: new Date(Math.max(ctx.clock.now().getTime(), current.updatedAt.getTime() + 1)),
      })
      .where(eq(d.id, current.id))
      .returning();
    hooks.afterCommit(() => publishChange(ctx, org, actor, row!, 'dashboard.updated'));
    return withOwner(tx, row!, org);
  });
}

export async function deleteDashboard(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  dashboardId: string,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    const current = await lockDashboard(tx, org, dashboardId);
    authorize(org, 'delete', resourceOf(current, org), 'Dashboard');
    await tx.delete(d).where(eq(d.id, current.id));
    hooks.afterCommit(() => publishChange(ctx, org, actor, current, 'dashboard.deleted'));
  });
}
