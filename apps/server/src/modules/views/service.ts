import { and, asc, eq, gt, inArray, isNull, ne, or, sql, type SQL } from 'drizzle-orm';
import { decodeCursor, encodeCursor } from '@nexus/shared';
import { formatRoom } from '@nexus/shared/realtime';
import { viewsContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import {
  allowed,
  authorize,
  loadProject,
  loadTeam,
  readableProjectCondition,
  readableTeamIds,
} from '../../authz/resources';
import { AppError, NotFoundError, ValidationError } from '../../lib/errors';
import type { OrgContext } from '../../http/route';
import type { EventActor } from '../../events/outbox';
import { assertReadableRefs, type ReferencedIds } from '../dashboards/refs';

type SavedView = viewsContract.SavedView;
type ViewConfig = viewsContract.ViewConfig;
type ViewRow = typeof schema.savedViews.$inferSelect;

const v = schema.savedViews;
const u = schema.users;
const ownerColumns = { id: u.id, name: u.name, avatarUrl: u.avatarUrl };
const DEFAULT_CONFIG: ViewConfig = viewsContract.viewConfigSchema.parse({});

/**
 * Saved issue views (policy kind 'savedView'): personal or shared with the organization,
 * optionally scoped to a team and/or project. Besides the policy, a view scoped to a team or
 * project is only visible to people who can read that team / project (the owner always sees
 * their own views). Filter ids are validated against the org and the caller's access.
 */

function resourceOf(row: Pick<ViewRow, 'ownerId' | 'shared'>, org: OrgContext) {
  return {
    kind: 'savedView' as const,
    isOwner: row.ownerId === org.subject.userId,
    shared: row.shared,
  };
}

function configOf(row: Pick<ViewRow, 'config'>): ViewConfig {
  const parsed = viewsContract.viewConfigSchema.safeParse(row.config);
  return parsed.success ? parsed.data : DEFAULT_CONFIG;
}

function toDto(
  row: ViewRow,
  owner: { id: string; name: string; avatarUrl: string | null } | null,
  org: OrgContext,
): SavedView {
  return {
    id: row.id,
    name: row.name,
    teamId: row.teamId,
    projectId: row.projectId,
    shared: row.shared,
    isOwner: row.ownerId === org.subject.userId,
    owner,
    config: configOf(row),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function withOwner(db: Executor, row: ViewRow, org: OrgContext): Promise<SavedView> {
  const [owner] = await db.select(ownerColumns).from(u).where(eq(u.id, row.ownerId)).limit(1);
  return toDto(row, owner ?? null, org);
}

/** Ids referenced by filters (all must exist in the org and be readable by the caller). */
export function configRefs(config: ViewConfig): ReferencedIds {
  const f = config.filters;
  const isId = (x: string | undefined): x is string =>
    x !== undefined && x !== 'me' && x !== 'none';
  return {
    stateIds: f.stateIds ?? [],
    labelIds: f.labelIds ?? [],
    userIds: [f.assigneeId, f.creatorId].filter(isId),
    projectIds: f.projectId ? [f.projectId] : [],
    milestoneIds: f.milestoneId ? [f.milestoneId] : [],
    issueIds: isId(f.parentId) ? [f.parentId] : [],
  };
}

function assertConsistent(projectId: string | null, config: ViewConfig): void {
  const filter = config.filters.projectId;
  if (projectId && filter && filter !== projectId)
    throw new ValidationError('The project filter must match the view’s project', [
      { path: 'body.config.filters.projectId', message: 'Does not match projectId' },
    ]);
}

/** Non-owners only see views whose team / project they can read (404 otherwise). */
async function assertScopeVisible(db: Executor, org: OrgContext, row: ViewRow): Promise<void> {
  if (row.ownerId === org.subject.userId) return;
  try {
    if (row.teamId) {
      const team = await loadTeam(db, org, row.teamId);
      authorize(org, 'read', { kind: 'team', team: team.ctx }, 'Team');
    }
    if (row.projectId) {
      const project = await loadProject(db, org, row.projectId);
      authorize(org, 'read', project.resource, 'Project');
    }
  } catch (err) {
    if (err instanceof AppError && err.status === 404) throw new NotFoundError('Saved view');
    throw err;
  }
}

function publishChange(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  row: Pick<ViewRow, 'id' | 'ownerId' | 'teamId' | 'projectId' | 'shared'>,
  type: 'view.created' | 'view.updated' | 'view.deleted',
) {
  // Owner's devices always; shared scoped views also to the team / project room (ids only).
  const rooms = [formatRoom('user', row.ownerId)];
  if (row.shared && row.teamId) rooms.push(formatRoom('team', row.teamId));
  if (row.shared && row.projectId) rooms.push(formatRoom('project', row.projectId));
  return ctx.realtime.publish(rooms, {
    type,
    orgId: org.id,
    actorId: actor.id,
    data: { id: row.id, teamId: row.teamId, projectId: row.projectId },
  });
}

async function lockView(tx: Executor, org: OrgContext, viewId: string): Promise<ViewRow> {
  const [row] = await tx
    .select()
    .from(v)
    .where(and(eq(v.id, viewId), eq(v.organizationId, org.id)))
    .for('update')
    .limit(1);
  if (!row) throw new NotFoundError('Saved view');
  return row;
}

export async function createView(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  input: {
    name: string;
    teamId?: string | null;
    projectId?: string | null;
    shared: boolean;
    config: ViewConfig;
  },
): Promise<SavedView> {
  authorize(
    org,
    'create',
    { kind: 'savedView', isOwner: true, shared: input.shared },
    'Saved view',
  );
  const teamId = input.teamId ?? null;
  const projectId = input.projectId ?? null;
  assertConsistent(projectId, input.config);
  const refs = configRefs(input.config);
  await assertReadableRefs(ctx.db, org, {
    ...refs,
    teamIds: teamId ? [teamId] : [],
    projectIds: [...(refs.projectIds ?? []), ...(projectId ? [projectId] : [])],
  });
  return inTransaction(ctx, async (tx, hooks) => {
    const [row] = await tx
      .insert(v)
      .values({
        organizationId: org.id,
        ownerId: org.subject.userId,
        name: input.name,
        teamId,
        projectId,
        shared: input.shared,
        config: input.config,
      })
      .returning();
    hooks.afterCommit(() => publishChange(ctx, org, actor, row!, 'view.created'));
    return withOwner(tx, row!, org);
  });
}

export async function getView(
  ctx: AppContext,
  org: OrgContext,
  viewId: string,
): Promise<SavedView> {
  const [row] = await ctx.db
    .select()
    .from(v)
    .where(and(eq(v.id, viewId), eq(v.organizationId, org.id)))
    .limit(1);
  if (!row) throw new NotFoundError('Saved view');
  authorize(org, 'read', resourceOf(row, org), 'Saved view');
  await assertScopeVisible(ctx.db, org, row);
  return withOwner(ctx.db, row, org);
}

export async function listViews(
  ctx: AppContext,
  org: OrgContext,
  query: {
    scope: 'all' | 'mine' | 'shared';
    teamId?: string;
    projectId?: string;
    cursor?: string;
    limit: number;
  },
): Promise<{ data: SavedView[]; pageInfo: { nextCursor: string | null; hasMore: boolean } }> {
  if (query.teamId || query.projectId)
    await assertReadableRefs(ctx.db, org, {
      teamIds: query.teamId ? [query.teamId] : [],
      projectIds: query.projectId ? [query.projectId] : [],
    });
  const me = org.subject.userId;
  const seesShared = allowed(org, 'read', { kind: 'savedView', isOwner: false, shared: true });
  const readableTeams = await readableTeamIds(ctx.db, org);
  const p = schema.projects;
  // Shared views of others: only when their team / project scope is readable by the caller.
  const scopeReadable = and(
    or(isNull(v.teamId), readableTeams.length ? inArray(v.teamId, readableTeams) : sql`false`),
    or(
      isNull(v.projectId),
      sql`EXISTS (SELECT 1 FROM ${p} WHERE ${p.id} = ${v.projectId} AND ${p.organizationId} = ${org.id} AND ${readableProjectCondition(org, readableTeams)})`,
    ),
  );
  const sharedByOthers = seesShared
    ? and(ne(v.ownerId, me), eq(v.shared, true), scopeReadable)
    : sql`false`;
  const visibility: SQL | undefined =
    query.scope === 'mine'
      ? eq(v.ownerId, me)
      : query.scope === 'shared'
        ? sharedByOthers
        : or(eq(v.ownerId, me), sharedByOthers);
  const cursor = decodeCursor(query.cursor);
  const sortKey = sql<string>`lower(${v.name})`;
  const rows = await ctx.db
    .select({ view: v, owner: ownerColumns, sortKey })
    .from(v)
    .leftJoin(u, eq(u.id, v.ownerId))
    .where(
      and(
        eq(v.organizationId, org.id),
        visibility,
        query.teamId ? eq(v.teamId, query.teamId) : undefined,
        query.projectId ? eq(v.projectId, query.projectId) : undefined,
        cursor && typeof cursor.k === 'string'
          ? or(gt(sortKey, cursor.k), and(eq(sortKey, cursor.k), gt(v.id, cursor.id)))
          : undefined,
      ),
    )
    .orderBy(sortKey, asc(v.id))
    .limit(query.limit + 1);
  const hasMore = rows.length > query.limit;
  const page = rows.slice(0, query.limit);
  const last = page.at(-1);
  return {
    data: page.map((r) => toDto(r.view, r.owner?.id ? r.owner : null, org)),
    pageInfo: {
      hasMore,
      nextCursor: hasMore && last ? encodeCursor({ k: last.sortKey, id: last.view.id }) : null,
    },
  };
}

export async function updateView(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  viewId: string,
  input: {
    name?: string;
    teamId?: string | null;
    projectId?: string | null;
    shared?: boolean;
    config?: ViewConfig;
  },
): Promise<SavedView> {
  return inTransaction(ctx, async (tx, hooks) => {
    const current = await lockView(tx, org, viewId);
    // Scope first: a view of a team / project the caller cannot read is a 404, never a 403.
    await assertScopeVisible(tx, org, current);
    authorize(org, 'update', resourceOf(current, org), 'Saved view');
    const teamId = input.teamId !== undefined ? input.teamId : current.teamId;
    const projectId = input.projectId !== undefined ? input.projectId : current.projectId;
    const config = input.config ?? configOf(current);
    assertConsistent(projectId, config);
    // Re-validate only what changes: existing references were checked when they were saved.
    const refs = input.config ? configRefs(input.config) : {};
    await assertReadableRefs(tx, org, {
      ...refs,
      teamIds: input.teamId ? [input.teamId] : [],
      projectIds: [...(refs.projectIds ?? []), ...(input.projectId ? [input.projectId] : [])],
    });
    const [row] = await tx
      .update(v)
      .set({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.shared !== undefined ? { shared: input.shared } : {}),
        ...(input.config !== undefined ? { config: input.config } : {}),
        teamId,
        projectId,
      })
      .where(eq(v.id, current.id))
      .returning();
    hooks.afterCommit(() => publishChange(ctx, org, actor, row!, 'view.updated'));
    return withOwner(tx, row!, org);
  });
}

export async function deleteView(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  viewId: string,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    const current = await lockView(tx, org, viewId);
    await assertScopeVisible(tx, org, current);
    authorize(org, 'delete', resourceOf(current, org), 'Saved view');
    await tx.delete(v).where(eq(v.id, current.id));
    hooks.afterCommit(() => publishChange(ctx, org, actor, current, 'view.deleted'));
  });
}
