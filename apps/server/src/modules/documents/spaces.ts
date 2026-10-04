import { and, asc, count, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm';
import { canReadSpace } from '@nexus/shared/authz';
import { QUOTAS, decodeCursor, encodeCursor, type OrgRole } from '@nexus/shared';
import { formatRoom } from '@nexus/shared/realtime';
import type { documentsContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AfterCommit, type AppContext } from '../../context';
import { recordAudit, type RequestMeta } from '../../events/audit';
import type { EventActor } from '../../events/outbox';
import {
  allowed,
  authorize,
  loadSpace,
  loadTeam,
  readableSpaceIds,
  roleOf,
  spaceCtxOf,
  type SpaceRow,
} from '../../authz/resources';
import { isUniqueViolation } from '../../lib/db-errors';
import { AppError, ConflictError, NotFoundError } from '../../lib/errors';
import { assertQuota, lockQuotaScope } from '../../lib/quota';
import type { OrgContext } from '../../http/route';
import { actorIdOf } from './events';

/**
 * Document spaces: visibility (public = every full member, private = members only; guests
 * always need membership), membership management and archival.
 */

type SpaceDto = documentsContract.Space;
type SpaceRole = documentsContract.SpaceRole;

const s = schema.spaces;
const sm = schema.spaceMembers;

const SPACE_NAME_KEY = 'spaces_org_name_key';
const duplicateName = () =>
  new ConflictError('A space with this name already exists', 'already_exists');

function toSpaceDto(
  org: OrgContext,
  row: SpaceRow,
  myRole: SpaceRole | null,
  memberCount: number,
): SpaceDto {
  const ctx = spaceCtxOf(row, myRole);
  const resource = {
    kind: 'space' as const,
    space: ctx,
    isCreator: row.createdById === org.subject.userId,
  };
  return {
    id: row.id,
    name: row.name,
    icon: row.icon,
    description: row.description,
    visibility: row.visibility,
    teamId: row.teamId,
    createdById: row.createdById,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    archivedAt: row.archivedAt?.toISOString() ?? null,
    myRole,
    memberCount,
    permissions: {
      canCreateDocuments: allowed(org, 'create', { kind: 'document', space: ctx, isCreator: true }),
      canAdminister: allowed(org, 'administer', resource),
      canJoin: allowed(org, 'join', resource),
    },
  };
}

const memberCountSql = sql<number>`(SELECT count(*)::int FROM space_members x WHERE x.space_id = spaces.id)`;

async function spaceDto(db: Executor, org: OrgContext, spaceId: string): Promise<SpaceDto> {
  const [row] = await db
    .select({ space: s, myRole: sm.role, memberCount: memberCountSql })
    .from(s)
    .leftJoin(sm, and(eq(sm.spaceId, s.id), eq(sm.userId, org.subject.userId)))
    .where(and(eq(s.id, spaceId), eq(s.organizationId, org.id)))
    .limit(1);
  if (!row) throw new NotFoundError('Space');
  return toSpaceDto(org, row.space, row.myRole, Number(row.memberCount));
}

// ------------------------------------------------------------------------------- queries

export async function listSpaces(
  ctx: AppContext,
  org: OrgContext,
  query: { includeArchived?: boolean },
): Promise<SpaceDto[]> {
  const ids = await readableSpaceIds(ctx.db, org);
  if (ids.length === 0) return [];
  const rows = await ctx.db
    .select({ space: s, myRole: sm.role, memberCount: memberCountSql })
    .from(s)
    .leftJoin(sm, and(eq(sm.spaceId, s.id), eq(sm.userId, org.subject.userId)))
    .where(
      and(
        eq(s.organizationId, org.id),
        inArray(s.id, ids),
        query.includeArchived ? undefined : isNull(s.archivedAt),
      ),
    )
    .orderBy(sql`lower(${s.name})`, asc(s.id));
  return rows.map((r) => toSpaceDto(org, r.space, r.myRole, Number(r.memberCount)));
}

export async function getSpace(ctx: AppContext, org: OrgContext, spaceId: string) {
  const access = await loadSpace(ctx.db, org, spaceId);
  authorize(org, 'read', access.resource, 'Space');
  return spaceDto(ctx.db, org, spaceId);
}

// ----------------------------------------------------------------------------- mutations

async function assertTeamReadable(tx: Executor, org: OrgContext, teamId: string): Promise<void> {
  const team = await loadTeam(tx, org, teamId);
  authorize(org, 'read', { kind: 'team', team: team.ctx }, 'Team');
}

export async function createSpace(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  input: documentsContract.CreateSpaceInput,
): Promise<SpaceDto> {
  authorize(org, 'create', { kind: 'spaceCollection' }, 'Space');
  try {
    const id = await inTransaction(ctx, async (tx, hooks) => {
      if (input.teamId) await assertTeamReadable(tx, org, input.teamId);
      await lockQuotaScope(tx, 'spaces', org.id);
      await assertQuota(
        tx,
        s,
        eq(s.organizationId, org.id),
        QUOTAS.spacesPerOrg,
        'spaces per organization',
      );
      const [row] = await tx
        .insert(s)
        .values({
          organizationId: org.id,
          name: input.name,
          icon: input.icon ?? null,
          description: input.description ?? null,
          visibility: input.visibility,
          teamId: input.teamId ?? null,
          createdById: org.subject.userId,
        })
        .returning({ id: s.id });
      // The creator administers the space (creation requires a full member role).
      await tx.insert(sm).values({
        spaceId: row!.id,
        userId: org.subject.userId,
        organizationId: org.id,
        role: 'admin',
      });
      hooks.afterCommit(() =>
        ctx.realtime.publish([formatRoom('user', org.subject.userId)], {
          type: 'space.created',
          orgId: org.id,
          actorId: actorIdOf(actor),
          data: { spaceId: row!.id },
        }),
      );
      return row!.id;
    });
    return spaceDto(ctx.db, org, id);
  } catch (err) {
    if (isUniqueViolation(err, SPACE_NAME_KEY)) throw duplicateName();
    throw err;
  }
}

/**
 * Ask the gateway to re-check subscriptions of every member who can no longer read the space
 * (space made private, member removed): their space/doc rooms and collab sessions must go.
 */
async function revalidateLostAudience(
  ctx: AppContext,
  orgId: string,
  spaceId: string,
  onlyUserIds?: readonly string[],
): Promise<void> {
  const [space] = await ctx.db
    .select({ visibility: s.visibility, archivedAt: s.archivedAt })
    .from(s)
    .where(and(eq(s.id, spaceId), eq(s.organizationId, orgId)))
    .limit(1);
  if (!space) return;
  const members = await ctx.db
    .select({
      userId: schema.memberships.userId,
      role: schema.memberships.role,
      spaceRole: sm.role,
    })
    .from(schema.memberships)
    .leftJoin(sm, and(eq(sm.spaceId, spaceId), eq(sm.userId, schema.memberships.userId)))
    .where(
      and(
        eq(schema.memberships.organizationId, orgId),
        onlyUserIds ? inArray(schema.memberships.userId, [...onlyUserIds]) : undefined,
      ),
    );
  const lost = members.filter((m) => !canReadSpace(m.role, spaceCtxOf(space, m.spaceRole)));
  for (let i = 0; i < lost.length; i += 50) {
    await Promise.all(
      lost
        .slice(i, i + 50)
        .map((m) => ctx.realtime.control({ type: 'revalidate', userId: m.userId, orgId })),
    );
  }
}

function publishSpaceUpdated(
  ctx: AppContext,
  hooks: AfterCommit,
  org: OrgContext,
  actor: EventActor,
  spaceId: string,
  changedFields: string[],
) {
  hooks.afterCommit(() =>
    ctx.realtime.publish([formatRoom('space', spaceId)], {
      type: 'space.updated',
      orgId: org.id,
      actorId: actorIdOf(actor),
      data: { spaceId, changedFields },
    }),
  );
}

export async function updateSpace(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  spaceId: string,
  input: documentsContract.UpdateSpaceInput,
  meta: RequestMeta,
): Promise<SpaceDto> {
  try {
    await inTransaction(ctx, async (tx, hooks) => {
      const access = await loadSpace(tx, org, spaceId);
      authorize(org, 'update', access.resource, 'Space');
      const [current] = await tx
        .select()
        .from(s)
        .where(and(eq(s.id, spaceId), eq(s.organizationId, org.id)))
        .for('update')
        .limit(1);
      if (!current) throw new NotFoundError('Space');
      if (current.archivedAt) throw new AppError('unprocessable', 'Space is archived');
      if (input.teamId) await assertTeamReadable(tx, org, input.teamId);
      const patch = {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.icon !== undefined ? { icon: input.icon } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
        ...(input.teamId !== undefined ? { teamId: input.teamId } : {}),
      };
      await tx.update(s).set(patch).where(eq(s.id, spaceId));
      const visibilityChanged =
        input.visibility !== undefined && input.visibility !== current.visibility;
      if (visibilityChanged) {
        await recordAudit(tx, {
          organizationId: org.id,
          actor,
          action: 'space.visibility_changed',
          targetType: 'space',
          targetId: spaceId,
          metadata: { from: current.visibility, to: input.visibility },
          request: meta,
        });
        if (input.visibility === 'private') {
          hooks.afterCommit(() => revalidateLostAudience(ctx, org.id, spaceId));
        }
      }
      publishSpaceUpdated(ctx, hooks, org, actor, spaceId, Object.keys(patch));
    });
  } catch (err) {
    if (isUniqueViolation(err, SPACE_NAME_KEY)) throw duplicateName();
    throw err;
  }
  return spaceDto(ctx.db, org, spaceId);
}

export async function setSpaceArchived(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  spaceId: string,
  archived: boolean,
  meta: RequestMeta,
): Promise<SpaceDto> {
  try {
    await inTransaction(ctx, async (tx, hooks) => {
      const access = await loadSpace(tx, org, spaceId);
      authorize(org, 'administer', access.resource, 'Space');
      if ((access.space.archivedAt !== null) === archived) {
        throw new AppError(
          'unprocessable',
          archived ? 'Space is already archived' : 'Space is not archived',
        );
      }
      await tx
        .update(s)
        .set({ archivedAt: archived ? ctx.clock.now() : null })
        .where(and(eq(s.id, spaceId), eq(s.organizationId, org.id)));
      if (archived) {
        await recordAudit(tx, {
          organizationId: org.id,
          actor,
          action: 'space.archived',
          targetType: 'space',
          targetId: spaceId,
          metadata: { name: access.space.name },
          request: meta,
        });
      }
      publishSpaceUpdated(ctx, hooks, org, actor, spaceId, ['archivedAt']);
    });
  } catch (err) {
    // Unarchiving while another live space took the name.
    if (isUniqueViolation(err, SPACE_NAME_KEY)) throw duplicateName();
    throw err;
  }
  return spaceDto(ctx.db, org, spaceId);
}

// ---------------------------------------------------------------------------- membership

export async function listSpaceMembers(
  ctx: AppContext,
  org: OrgContext,
  spaceId: string,
  query: { cursor?: string; limit: number },
): Promise<{
  data: documentsContract.SpaceMember[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}> {
  const access = await loadSpace(ctx.db, org, spaceId);
  authorize(org, 'read', access.resource, 'Space');
  const cursor = decodeCursor(query.cursor);
  const u = schema.users;
  const sortName = sql<string>`lower(${u.name})`;
  const rows = await ctx.db
    .select({
      userId: u.id,
      name: u.name,
      avatarUrl: u.avatarUrl,
      role: sm.role,
      orgRole: schema.memberships.role,
      joinedAt: sm.createdAt,
      sortName,
    })
    .from(sm)
    .innerJoin(u, eq(u.id, sm.userId))
    .innerJoin(
      schema.memberships,
      and(eq(schema.memberships.userId, sm.userId), eq(schema.memberships.organizationId, org.id)),
    )
    .where(
      and(
        eq(sm.spaceId, spaceId),
        eq(sm.organizationId, org.id),
        cursor && typeof cursor.k === 'string'
          ? or(gt(sortName, cursor.k), and(eq(sortName, cursor.k), gt(u.id, cursor.id)))
          : undefined,
      ),
    )
    .orderBy(sortName, asc(u.id))
    .limit(query.limit + 1);
  const hasMore = rows.length > query.limit;
  const page = rows.slice(0, query.limit);
  const last = page.at(-1);
  return {
    data: page.map((r) => ({
      userId: r.userId,
      name: r.name,
      avatarUrl: r.avatarUrl,
      role: r.role,
      orgRole: r.orgRole,
      joinedAt: r.joinedAt.toISOString(),
    })),
    pageInfo: {
      hasMore,
      nextCursor: hasMore && last ? encodeCursor({ k: last.sortName, id: last.userId }) : null,
    },
  };
}

function assertAdminEligible(orgRole: OrgRole, role: SpaceRole) {
  if (role === 'admin' && (orgRole === 'guest' || orgRole === 'viewer')) {
    throw new AppError('unprocessable', 'Guests and viewers cannot administer spaces');
  }
}

/**
 * Membership changes of one space are serialized (the last-admin rule reads several rows;
 * row locks taken in different orders by concurrent demotions would deadlock).
 */
async function lockMembership(tx: Executor, spaceId: string): Promise<void> {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${`space-members:${spaceId}`}, 0))`,
  );
}

/**
 * A space with other members must keep at least one admin. Callers hold lockMembership, so
 * two concurrent demotions cannot both pass.
 */
async function assertNotLastAdmin(tx: Executor, spaceId: string, userId: string): Promise<void> {
  const admins = await tx
    .select({ userId: sm.userId })
    .from(sm)
    .where(and(eq(sm.spaceId, spaceId), eq(sm.role, 'admin')));
  if (admins.length !== 1 || admins[0]!.userId !== userId) return;
  const [others] = await tx
    .select({ n: count() })
    .from(sm)
    .where(and(eq(sm.spaceId, spaceId), sql`${sm.userId} <> ${userId}`));
  if (Number(others?.n ?? 0) > 0) {
    throw new AppError(
      'unprocessable',
      'The last space admin cannot step down; make another member an admin first',
    );
  }
}

function membershipChanged(
  ctx: AppContext,
  hooks: AfterCommit,
  org: OrgContext,
  actor: EventActor,
  spaceId: string,
  userId: string,
  change: 'added' | 'updated' | 'removed',
) {
  hooks.afterCommit(async () => {
    await ctx.realtime.control({ type: 'revalidate', userId, orgId: org.id });
    await ctx.realtime.publish([formatRoom('space', spaceId)], {
      type: 'space.members_changed',
      orgId: org.id,
      actorId: actorIdOf(actor),
      data: { spaceId, userId, change },
    });
    await ctx.realtime.publish([formatRoom('user', userId)], {
      type: 'space.membership_changed',
      orgId: org.id,
      actorId: actorIdOf(actor),
      data: { spaceId, change },
    });
  });
}

async function memberDto(
  db: Executor,
  orgId: string,
  spaceId: string,
  userId: string,
): Promise<documentsContract.SpaceMember> {
  const [row] = await db
    .select({
      userId: schema.users.id,
      name: schema.users.name,
      avatarUrl: schema.users.avatarUrl,
      role: sm.role,
      orgRole: schema.memberships.role,
      joinedAt: sm.createdAt,
    })
    .from(sm)
    .innerJoin(schema.users, eq(schema.users.id, sm.userId))
    .innerJoin(
      schema.memberships,
      and(eq(schema.memberships.userId, sm.userId), eq(schema.memberships.organizationId, orgId)),
    )
    .where(and(eq(sm.spaceId, spaceId), eq(sm.userId, userId), eq(sm.organizationId, orgId)))
    .limit(1);
  if (!row) throw new NotFoundError('Space member');
  return { ...row, joinedAt: row.joinedAt.toISOString() };
}

export async function addSpaceMember(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  spaceId: string,
  input: { userId: string; role: SpaceRole },
  meta: RequestMeta,
): Promise<documentsContract.SpaceMember> {
  await inTransaction(ctx, async (tx, hooks) => {
    const access = await loadSpace(tx, org, spaceId);
    authorize(org, 'administer', access.resource, 'Space');
    await lockMembership(tx, spaceId);
    const targetRole = await roleOf(tx, org.id, input.userId);
    if (!targetRole) throw new NotFoundError('User');
    assertAdminEligible(targetRole, input.role);
    const inserted = await tx
      .insert(sm)
      .values({ spaceId, userId: input.userId, organizationId: org.id, role: input.role })
      .onConflictDoNothing()
      .returning({ userId: sm.userId });
    if (inserted.length === 0) {
      throw new ConflictError('The user is already a member of this space', 'already_exists');
    }
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'space.member_added',
      targetType: 'space',
      targetId: spaceId,
      metadata: { userId: input.userId, role: input.role },
      request: meta,
    });
    membershipChanged(ctx, hooks, org, actor, spaceId, input.userId, 'added');
  });
  return memberDto(ctx.db, org.id, spaceId, input.userId);
}

export async function updateSpaceMember(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  spaceId: string,
  userId: string,
  role: SpaceRole,
): Promise<documentsContract.SpaceMember> {
  await inTransaction(ctx, async (tx, hooks) => {
    const access = await loadSpace(tx, org, spaceId);
    authorize(org, 'administer', access.resource, 'Space');
    await lockMembership(tx, spaceId);
    const [membership] = await tx
      .select({ role: sm.role })
      .from(sm)
      .where(and(eq(sm.spaceId, spaceId), eq(sm.userId, userId), eq(sm.organizationId, org.id)))
      .for('update')
      .limit(1);
    if (!membership) throw new NotFoundError('Space member');
    const targetRole = await roleOf(tx, org.id, userId);
    if (!targetRole) throw new NotFoundError('Space member');
    assertAdminEligible(targetRole, role);
    if (membership.role === role) return;
    if (membership.role === 'admin') await assertNotLastAdmin(tx, spaceId, userId);
    await tx
      .update(sm)
      .set({ role })
      .where(and(eq(sm.spaceId, spaceId), eq(sm.userId, userId)));
    membershipChanged(ctx, hooks, org, actor, spaceId, userId, 'updated');
  });
  return memberDto(ctx.db, org.id, spaceId, userId);
}

/** Remove a member (space admins / org admins) or leave (self). */
export async function removeSpaceMember(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  spaceId: string,
  userId: string,
  meta: RequestMeta,
): Promise<void> {
  const self = userId === org.subject.userId;
  await inTransaction(ctx, async (tx, hooks) => {
    const access = await loadSpace(tx, org, spaceId);
    authorize(org, self ? 'read' : 'administer', access.resource, 'Space');
    await lockMembership(tx, spaceId);
    const [membership] = await tx
      .select({ role: sm.role })
      .from(sm)
      .where(and(eq(sm.spaceId, spaceId), eq(sm.userId, userId), eq(sm.organizationId, org.id)))
      .for('update')
      .limit(1);
    if (!membership) {
      if (self) throw new AppError('unprocessable', 'You are not a member of this space');
      throw new NotFoundError('Space member');
    }
    if (membership.role === 'admin') await assertNotLastAdmin(tx, spaceId, userId);
    await tx.delete(sm).where(and(eq(sm.spaceId, spaceId), eq(sm.userId, userId)));
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'space.member_removed',
      targetType: 'space',
      targetId: spaceId,
      metadata: { userId, self },
      request: meta,
    });
    membershipChanged(ctx, hooks, org, actor, spaceId, userId, 'removed');
  });
}

export async function joinSpace(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  spaceId: string,
): Promise<SpaceDto> {
  await inTransaction(ctx, async (tx, hooks) => {
    const access = await loadSpace(tx, org, spaceId);
    authorize(org, 'join', access.resource, 'Space');
    await lockMembership(tx, spaceId);
    if (access.space.archivedAt) throw new AppError('unprocessable', 'Space is archived');
    await tx
      .insert(sm)
      .values({ spaceId, userId: org.subject.userId, organizationId: org.id, role: 'member' })
      .onConflictDoNothing();
    membershipChanged(ctx, hooks, org, actor, spaceId, org.subject.userId, 'added');
  });
  return spaceDto(ctx.db, org, spaceId);
}

export { revalidateLostAudience };
