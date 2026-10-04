import { and, asc, count, eq, gt, ilike, inArray, isNull, notInArray, or, sql } from 'drizzle-orm';
import {
  QUOTAS,
  decodeCursor,
  encodeCursor,
  isValidSlug,
  slugify,
  type AssignableOrgRole,
  type OrgRole,
} from '@nexus/shared';
import {
  orgSettingsSchema,
  type Member,
  type OrgSettings,
  type Organization,
} from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AfterCommit, type AppContext } from '../../context';
import { recordAudit, type RequestMeta } from '../../events/audit';
import { emit } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import { authorize } from '../../authz/resources';
import { isUniqueViolation } from '../../lib/db-errors';
import { escapeLike } from '../../lib/sql';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../lib/errors';
import { randomToken } from '../../lib/crypto';
import { verifyPassword } from '../../lib/password';
import { assertQuota, lockQuotaScope } from '../../lib/quota';
import type { OrgContext } from '../../http/route';
import type { Principal } from '../../auth/principal';
import { formatRoom } from '@nexus/shared/realtime';
import {
  emitProjectUpdated,
  publishProject,
  realtimeSnapshot,
  recordProjectActivity,
} from '../projects/common';
import { provisionOrganization } from './provision';

export type OrgRow = typeof schema.organizations.$inferSelect;

export const DEFAULT_ORG_SETTINGS: OrgSettings = orgSettingsSchema.parse({});

export function settingsOf(row: Pick<OrgRow, 'settings'>): OrgSettings {
  const parsed = orgSettingsSchema.safeParse(row.settings ?? {});
  return parsed.success ? parsed.data : DEFAULT_ORG_SETTINGS;
}

async function memberCount(db: Executor, orgId: string): Promise<number> {
  const [r] = await db
    .select({ n: count() })
    .from(schema.memberships)
    .where(eq(schema.memberships.organizationId, orgId));
  return Number(r?.n ?? 0);
}

/**
 * Tell every open tab of the people concerned that their membership changed (role, ownership,
 * removal, organization deleted), on their personal room: the web app re-reads its memberships
 * and permissions instead of acting on stale ones until a reload.
 */
function publishMembershipChange(
  ctx: AppContext,
  hooks: AfterCommit,
  input: {
    orgId: string;
    actor: EventActor;
    type: 'membership.updated' | 'membership.removed';
    changes: Array<{ userId: string; role: OrgRole | null }>;
  },
): void {
  if (input.changes.length === 0) return;
  hooks.afterCommit(async () => {
    for (const change of input.changes)
      await ctx.realtime.publish([formatRoom('user', change.userId)], {
        type: input.type,
        orgId: input.orgId,
        actorId: input.actor.id,
        data: { organizationId: input.orgId, role: change.role },
      });
  });
}

export async function toOrganizationDto(
  db: Executor,
  row: OrgRow,
  role: OrgRole,
): Promise<Organization> {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    icon: row.icon,
    settings: settingsOf(row),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    role,
    memberCount: await memberCount(db, row.id),
  };
}

export async function getOrg(db: Executor, orgId: string): Promise<OrgRow> {
  const [row] = await db
    .select()
    .from(schema.organizations)
    .where(and(eq(schema.organizations.id, orgId), isNull(schema.organizations.deletedAt)))
    .limit(1);
  if (!row) throw new NotFoundError('Organization');
  return row;
}

// ------------------------------------------------------------------------------ lifecycle

/** Organizations a user belongs to are listed whole (org switcher): bound them. */
export async function assertMembershipQuota(tx: Executor, userId: string): Promise<void> {
  await lockQuotaScope(tx, 'memberships', userId);
  await assertQuota(
    tx,
    schema.memberships,
    eq(schema.memberships.userId, userId),
    QUOTAS.membershipsPerUser,
    'organizations per person',
  );
}

export async function createOrganization(
  ctx: AppContext,
  principal: Principal,
  input: { name: string; slug?: string; icon?: string | null },
  meta: RequestMeta,
): Promise<OrgRow> {
  const explicit = input.slug !== undefined;
  const base =
    input.slug ??
    (slugify(input.name) ||
      `org-${randomToken(4)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')}`);
  if (!isValidSlug(base))
    throw new ValidationError('This URL slug is not available', [
      { path: 'body.slug', message: 'Invalid or reserved slug' },
    ]);

  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = attempt === 0 ? base : `${base.slice(0, 40)}-${attempt + 1}`;
    if (!isValidSlug(candidate)) continue;
    try {
      return await inTransaction(ctx, async (tx) => {
        await assertMembershipQuota(tx, principal.userId);
        const [org] = await tx
          .insert(schema.organizations)
          .values({
            name: input.name,
            slug: candidate,
            icon: input.icon ?? null,
            settings: DEFAULT_ORG_SETTINGS,
            createdById: principal.userId,
          })
          .returning();
        await tx
          .insert(schema.memberships)
          .values({ organizationId: org!.id, userId: principal.userId, role: 'owner' });
        await provisionOrganization(tx, org!.id, org!.name, principal.userId);
        await recordAudit(tx, {
          organizationId: org!.id,
          actor: { type: 'user', id: principal.userId },
          action: 'org.created',
          targetType: 'organization',
          targetId: org!.id,
          metadata: { slug: candidate },
          request: meta,
        });
        return org!;
      });
    } catch (err) {
      if (isUniqueViolation(err, 'organizations_slug_live_key')) {
        if (explicit) throw new ConflictError('This URL slug is already taken', 'already_exists');
        continue;
      }
      throw err;
    }
  }
  throw new ConflictError('Could not allocate a unique slug; please choose one', 'already_exists');
}

export async function updateOrganization(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  input: { name?: string; slug?: string; icon?: string | null; settings?: Partial<OrgSettings> },
  meta: RequestMeta,
): Promise<OrgRow> {
  authorize(org, 'update', { kind: 'organization' }, 'Organization');
  if (input.slug !== undefined && !isValidSlug(input.slug)) {
    throw new ValidationError('This URL slug is not available', [
      { path: 'body.slug', message: 'Invalid or reserved slug' },
    ]);
  }
  try {
    return await inTransaction(ctx, async (tx) => {
      const [current] = await tx
        .select()
        .from(schema.organizations)
        .where(eq(schema.organizations.id, org.id))
        .for('update')
        .limit(1);
      if (!current || current.deletedAt) throw new NotFoundError('Organization');
      const settings = input.settings
        ? orgSettingsSchema.parse({ ...settingsOf(current), ...input.settings })
        : undefined;
      const [updated] = await tx
        .update(schema.organizations)
        .set({
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.icon !== undefined ? { icon: input.icon } : {}),
          ...(settings ? { settings } : {}),
        })
        .where(eq(schema.organizations.id, org.id))
        .returning();
      const changed = Object.keys(input).filter(
        (k) => (input as Record<string, unknown>)[k] !== undefined,
      );
      await recordAudit(tx, {
        organizationId: org.id,
        actor,
        action: 'org.updated',
        targetType: 'organization',
        targetId: org.id,
        metadata: {
          fields: changed,
          ...(input.slug ? { slug: { from: current.slug, to: input.slug } } : {}),
        },
        request: meta,
      });
      return updated!;
    });
  } catch (err) {
    if (isUniqueViolation(err, 'organizations_slug_live_key'))
      throw new ConflictError('This URL slug is already taken', 'already_exists');
    throw err;
  }
}

/**
 * Soft-delete: the org disappears immediately for everyone (all access paths filter
 * deleted_at), its slug is released, and the retention job hard-deletes it after 30 days.
 */
export async function deleteOrganization(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  confirmSlug: string,
  meta: RequestMeta,
): Promise<void> {
  authorize(org, 'delete', { kind: 'organization' }, 'Organization');
  if (confirmSlug !== org.slug)
    throw new ValidationError('Type the organization URL slug to confirm deletion', [
      { path: 'body.confirmSlug', message: 'Does not match' },
    ]);
  await inTransaction(ctx, async (tx, hooks) => {
    const rows = await tx
      .update(schema.organizations)
      .set({ deletedAt: ctx.clock.now() })
      .where(and(eq(schema.organizations.id, org.id), isNull(schema.organizations.deletedAt)))
      .returning({ id: schema.organizations.id });
    if (rows.length === 0) throw new NotFoundError('Organization');
    const members = await tx
      .select({ userId: schema.memberships.userId })
      .from(schema.memberships)
      .where(eq(schema.memberships.organizationId, org.id));
    // API keys stop working immediately (their org join also filters deleted orgs).
    await tx
      .update(schema.apiKeys)
      .set({ revokedAt: ctx.clock.now() })
      .where(and(eq(schema.apiKeys.organizationId, org.id), isNull(schema.apiKeys.revokedAt)));
    await tx
      .update(schema.invitations)
      .set({ revokedAt: ctx.clock.now() })
      .where(
        and(
          eq(schema.invitations.organizationId, org.id),
          isNull(schema.invitations.acceptedAt),
          isNull(schema.invitations.revokedAt),
        ),
      );
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'org.deleted',
      targetType: 'organization',
      targetId: org.id,
      metadata: { slug: org.slug },
      request: meta,
    });
    hooks.afterCommit(() => ctx.realtime.control({ type: 'org_revoked', orgId: org.id }));
    publishMembershipChange(ctx, hooks, {
      orgId: org.id,
      actor,
      type: 'membership.removed',
      changes: members.map((m) => ({ userId: m.userId, role: null })),
    });
  });
}

export async function transferOwnership(
  ctx: AppContext,
  org: OrgContext,
  principal: Principal,
  input: { newOwnerUserId: string; password: string },
  meta: RequestMeta,
): Promise<void> {
  authorize(org, 'administer', { kind: 'organization' }, 'Organization');
  const [me] = await ctx.db
    .select({ passwordHash: schema.users.passwordHash })
    .from(schema.users)
    .where(eq(schema.users.id, principal.userId))
    .limit(1);
  if (me?.passwordHash && !(await verifyPassword(me.passwordHash, input.password))) {
    throw new ValidationError('Password is incorrect', [
      { path: 'body.password', message: 'Password is incorrect' },
    ]);
  }
  await inTransaction(ctx, async (tx, hooks) => {
    // Lock both memberships in a stable order to avoid deadlocks with concurrent role edits.
    const rows = await tx
      .select()
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.organizationId, org.id),
          inArray(schema.memberships.userId, [principal.userId, input.newOwnerUserId]),
        ),
      )
      .orderBy(asc(schema.memberships.userId))
      .for('update');
    const current = rows.find((r) => r.userId === principal.userId);
    const target = rows.find((r) => r.userId === input.newOwnerUserId);
    if (!current || current.role !== 'owner')
      throw new ForbiddenError('Only the owner can transfer ownership');
    if (!target) throw new NotFoundError('Member');
    authorize(
      org,
      'administer',
      { kind: 'member', targetRole: target.role, isSelf: target.userId === principal.userId },
      'Member',
    );
    // Demote first: the single-owner unique index forbids two owners even transiently.
    await tx
      .update(schema.memberships)
      .set({ role: 'admin' })
      .where(eq(schema.memberships.id, current.id));
    await tx
      .update(schema.memberships)
      .set({ role: 'owner' })
      .where(eq(schema.memberships.id, target.id));
    await recordAudit(tx, {
      organizationId: org.id,
      actor: { type: 'user', id: principal.userId },
      action: 'org.ownership_transferred',
      targetType: 'user',
      targetId: target.userId,
      metadata: { previousOwner: principal.userId },
      request: meta,
    });
    hooks.afterCommit(async () => {
      await ctx.realtime.control({ type: 'revalidate', userId: principal.userId, orgId: org.id });
      await ctx.realtime.control({ type: 'revalidate', userId: target.userId, orgId: org.id });
    });
    publishMembershipChange(ctx, hooks, {
      orgId: org.id,
      actor: { type: 'user', id: principal.userId },
      type: 'membership.updated',
      changes: [
        { userId: principal.userId, role: 'admin' },
        { userId: target.userId, role: 'owner' },
      ],
    });
  });
}

// -------------------------------------------------------------------------------- members

/** Members page with the cursor resuming after each member (GraphQL edges need per-item cursors). */
export async function listMemberPage(
  ctx: AppContext,
  org: OrgContext,
  query: { q?: string; role?: OrgRole; cursor?: string; limit: number },
): Promise<{
  data: Array<{ member: Member; cursor: string }>;
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}> {
  authorize(org, 'read', { kind: 'member', targetRole: 'member', isSelf: false }, 'Organization');
  const cursor = decodeCursor(query.cursor);
  const m = schema.memberships;
  const u = schema.users;
  // Guests and viewers never see other members' emails — so they must not be able to search by
  // them either (a substring filter is an oracle that reveals an address character by character).
  const hideEmail = org.role === 'guest' || org.role === 'viewer';
  const rows = await ctx.db
    .select({
      userId: u.id,
      name: u.name,
      email: u.email,
      avatarUrl: u.avatarUrl,
      role: m.role,
      joinedAt: m.createdAt,
      sortName: sql<string>`lower(${u.name})`,
    })
    .from(m)
    .innerJoin(u, eq(u.id, m.userId))
    .where(
      and(
        eq(m.organizationId, org.id),
        query.role ? eq(m.role, query.role) : undefined,
        query.q
          ? or(
              ilike(u.name, `%${escapeLike(query.q)}%`),
              hideEmail ? undefined : ilike(u.email, `%${escapeLike(query.q)}%`),
            )
          : undefined,
        cursor && typeof cursor.k === 'string'
          ? or(
              gt(sql`lower(${u.name})`, cursor.k),
              and(eq(sql`lower(${u.name})`, cursor.k), gt(u.id, cursor.id)),
            )
          : undefined,
      ),
    )
    .orderBy(sql`lower(${u.name})`, asc(u.id))
    .limit(query.limit + 1);
  const hasMore = rows.length > query.limit;
  const page = rows.slice(0, query.limit).map((r) => ({
    member: {
      userId: r.userId,
      name: r.name,
      email: hideEmail && r.userId !== org.subject.userId ? null : r.email,
      avatarUrl: r.avatarUrl,
      role: r.role,
      joinedAt: r.joinedAt.toISOString(),
    },
    cursor: encodeCursor({ k: r.sortName, id: r.userId }),
  }));
  return {
    data: page,
    pageInfo: { hasMore, nextCursor: hasMore ? (page.at(-1)?.cursor ?? null) : null },
  };
}

export async function listMembers(
  ctx: AppContext,
  org: OrgContext,
  query: { q?: string; role?: OrgRole; cursor?: string; limit: number },
): Promise<{ data: Member[]; pageInfo: { nextCursor: string | null; hasMore: boolean } }> {
  const page = await listMemberPage(ctx, org, query);
  return { data: page.data.map((m) => m.member), pageInfo: page.pageInfo };
}

export async function changeMemberRole(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  userId: string,
  newRole: AssignableOrgRole,
  meta: RequestMeta,
): Promise<Member> {
  return inTransaction(ctx, async (tx, hooks) => {
    // Row lock: two admins editing the same membership concurrently are serialized.
    const [target] = await tx
      .select()
      .from(schema.memberships)
      .where(
        and(eq(schema.memberships.organizationId, org.id), eq(schema.memberships.userId, userId)),
      )
      .for('update')
      .limit(1);
    if (!target) throw new NotFoundError('Member');
    authorize(
      org,
      'update',
      { kind: 'member', targetRole: target.role, isSelf: userId === org.subject.userId, newRole },
      'Member',
    );
    if (target.role !== newRole) {
      await tx
        .update(schema.memberships)
        .set({ role: newRole })
        .where(eq(schema.memberships.id, target.id));
      if (newRole === 'guest' || newRole === 'viewer') {
        // Guests and viewers cannot lead teams or administer spaces/channels.
        await tx
          .update(schema.teamMembers)
          .set({ role: 'member' })
          .where(
            and(
              eq(schema.teamMembers.organizationId, org.id),
              eq(schema.teamMembers.userId, userId),
            ),
          );
        await tx
          .update(schema.spaceMembers)
          .set({ role: 'member' })
          .where(
            and(
              eq(schema.spaceMembers.organizationId, org.id),
              eq(schema.spaceMembers.userId, userId),
            ),
          );
        await tx
          .update(schema.channelMembers)
          .set({ role: 'member' })
          .where(
            and(
              eq(schema.channelMembers.organizationId, org.id),
              eq(schema.channelMembers.userId, userId),
            ),
          );
      }
      await recordAudit(tx, {
        organizationId: org.id,
        actor,
        action: 'member.role_changed',
        targetType: 'user',
        targetId: userId,
        metadata: { from: target.role, to: newRole },
        request: meta,
      });
      await emit(tx, 'member.role_changed', {
        organizationId: org.id,
        aggregateType: 'member',
        aggregateId: userId,
        actor,
        payload: { userId, from: target.role, to: newRole },
      });
      hooks.afterCommit(() => ctx.realtime.control({ type: 'revalidate', userId, orgId: org.id }));
      publishMembershipChange(ctx, hooks, {
        orgId: org.id,
        actor,
        type: 'membership.updated',
        changes: [{ userId, role: newRole }],
      });
    }
    const [u] = await tx.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
    return {
      userId,
      name: u!.name,
      email: u!.email,
      avatarUrl: u!.avatarUrl,
      role: newRole,
      joinedAt: target.createdAt.toISOString(),
    };
  });
}

/**
 * Remove every org-scoped relationship of a departing member. Content they authored stays
 * (attributed to them); access-granting rows, personal state and credentials go.
 */
export async function removeMemberData(
  tx: Executor,
  orgId: string,
  userId: string,
  now: Date,
): Promise<void> {
  const byOrgUser = <T extends { organizationId: unknown; userId: unknown }>(t: T) =>
    and(eq(t.organizationId as never, orgId), eq(t.userId as never, userId));
  await tx.delete(schema.teamMembers).where(byOrgUser(schema.teamMembers));
  await tx.delete(schema.projectMembers).where(byOrgUser(schema.projectMembers));
  await tx.delete(schema.spaceMembers).where(byOrgUser(schema.spaceMembers));
  // Leave conversations in channels; DM rows are kept so the other participants' history is intact
  // (the departed user can no longer reach them — org membership gates every access path).
  const dmChannels = tx
    .select({ id: schema.channels.id })
    .from(schema.channels)
    .where(
      and(
        eq(schema.channels.organizationId, orgId),
        inArray(schema.channels.type, ['dm', 'group_dm']),
      ),
    );
  await tx
    .delete(schema.channelMembers)
    .where(
      and(
        byOrgUser(schema.channelMembers),
        notInArray(schema.channelMembers.channelId, dmChannels),
      ),
    );
  await tx.delete(schema.issueSubscribers).where(byOrgUser(schema.issueSubscribers));
  await tx.delete(schema.documentFavorites).where(byOrgUser(schema.documentFavorites));
  await tx.delete(schema.notifications).where(byOrgUser(schema.notifications));
  await tx.delete(schema.notificationSettings).where(byOrgUser(schema.notificationSettings));
  await tx.delete(schema.recentSearches).where(byOrgUser(schema.recentSearches));
  await tx
    .delete(schema.savedViews)
    .where(
      and(
        eq(schema.savedViews.organizationId, orgId),
        eq(schema.savedViews.ownerId, userId),
        eq(schema.savedViews.shared, false),
      ),
    );
  await tx
    .delete(schema.dashboards)
    .where(
      and(
        eq(schema.dashboards.organizationId, orgId),
        eq(schema.dashboards.ownerId, userId),
        eq(schema.dashboards.shared, false),
      ),
    );
  // Credentials minted by the member must not outlive their access.
  await tx
    .update(schema.apiKeys)
    .set({ revokedAt: now })
    .where(
      and(
        eq(schema.apiKeys.organizationId, orgId),
        eq(schema.apiKeys.createdById, userId),
        isNull(schema.apiKeys.revokedAt),
      ),
    );
}

export async function removeMember(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  userId: string,
  meta: RequestMeta,
): Promise<void> {
  const isSelf = userId === org.subject.userId;
  await inTransaction(ctx, async (tx, hooks) => {
    const [target] = await tx
      .select()
      .from(schema.memberships)
      .where(
        and(eq(schema.memberships.organizationId, org.id), eq(schema.memberships.userId, userId)),
      )
      .for('update')
      .limit(1);
    if (!target) throw new NotFoundError('Member');
    authorize(org, 'delete', { kind: 'member', targetRole: target.role, isSelf }, 'Member');
    await tx.delete(schema.memberships).where(eq(schema.memberships.id, target.id));
    await removeMemberData(tx, org.id, userId, ctx.clock.now());
    // A project's lead is always one of its members: projects led by the departed member lose
    // their lead (recorded in the project history like any lead change).
    const unled = await tx
      .update(schema.projects)
      .set({ leadId: null })
      .where(and(eq(schema.projects.organizationId, org.id), eq(schema.projects.leadId, userId)))
      .returning();
    for (const project of unled) {
      await recordProjectActivity(tx, org, actor, project.id, 'updated', {
        leadId: { from: userId, to: null },
      });
      await emitProjectUpdated(tx, org, actor, project, ['leadId']);
      publishProject(ctx, hooks, org, actor, project.id, 'project.updated', {
        project: realtimeSnapshot(project),
        changedFields: ['leadId'],
      });
    }
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: isSelf ? 'member.left' : 'member.removed',
      targetType: 'user',
      targetId: userId,
      metadata: { role: target.role },
      request: meta,
    });
    await emit(tx, 'member.removed', {
      organizationId: org.id,
      aggregateType: 'member',
      aggregateId: userId,
      actor,
      payload: { userId, role: target.role, self: isSelf },
    });
    hooks.afterCommit(() => ctx.realtime.control({ type: 'revalidate', userId, orgId: org.id }));
    publishMembershipChange(ctx, hooks, {
      orgId: org.id,
      actor,
      type: 'membership.removed',
      changes: [{ userId, role: null }],
    });
  });
}
