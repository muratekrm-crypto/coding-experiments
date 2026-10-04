import { and, asc, count, desc, eq, gt, ilike, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { decodeCursor, encodeCursor, type ChannelType } from '@nexus/shared';
import { formatRoom } from '@nexus/shared/realtime';
import type { chatContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { recordAudit, type RequestMeta } from '../../events/audit';
import type { EventActor } from '../../events/outbox';
import {
  allowed,
  assertMembers,
  authorize,
  channelCtxOf,
  loadChannel,
  loadTeam,
} from '../../authz/resources';
import { isUniqueViolation } from '../../lib/db-errors';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors';
import type { OrgContext } from '../../http/route';
import { escapeLike } from '../organizations/service';
import {
  assertNotArchived,
  isDirect,
  readableChannel,
  unprocessable,
  type ChannelAccess,
} from './access';
import { directTypeFor, dmKeyOf } from './logic';
import {
  channelSelection,
  channelView,
  readStateOf,
  toChannelDtos,
  viewerMembershipJoin,
} from './views';

type Channel = chatContract.Channel;
type ChannelMember = chatContract.ChannelMember;

const c = schema.channels;
const cm = schema.channelMembers;

type Page<T> = { data: T[]; pageInfo: { nextCursor: string | null; hasMore: boolean } };

const NAME_TAKEN = 'A channel with this name already exists';

function nameConflict(err: unknown): never {
  if (isUniqueViolation(err, 'channels_org_name_key'))
    throw new ConflictError(NAME_TAKEN, 'already_exists');
  throw err;
}

/** Empty strings clear optional text fields. */
const blankToNull = (v: string | null | undefined): string | null | undefined =>
  v === undefined ? undefined : v === null || v.trim() === '' ? null : v;

// ---------------------------------------------------------------------------------- lists

/** Activity sort key (µs since epoch) — exact, so keyset paging never skips rows. */
const activityKey = sql<number>`(extract(epoch from coalesce(${c.lastMessageAt}, ${c.createdAt})) * 1000000)::bigint`;

/** Channels the caller belongs to, most recently active first, with unread/mention counters. */
export async function listMyChannels(
  ctx: AppContext,
  org: OrgContext,
  query: { includeArchived?: boolean; types?: ChannelType[]; cursor?: string; limit: number },
): Promise<Page<Channel>> {
  const userId = org.subject.userId;
  const cursor = decodeCursor(query.cursor);
  const cursorKey = cursor && typeof cursor.k === 'number' ? cursor.k : null;
  const rows = await ctx.db
    .select({ ...channelSelection(userId), activity: activityKey })
    .from(c)
    .innerJoin(cm, viewerMembershipJoin(userId))
    .where(
      and(
        eq(c.organizationId, org.id),
        eq(cm.organizationId, org.id),
        query.includeArchived ? undefined : isNull(c.archivedAt),
        query.types && query.types.length > 0 ? inArray(c.type, query.types) : undefined,
        cursor && cursorKey !== null
          ? or(
              lt(activityKey, sql`${cursorKey}::bigint`),
              and(eq(activityKey, sql`${cursorKey}::bigint`), lt(c.id, cursor.id)),
            )
          : undefined,
      ),
    )
    .orderBy(desc(activityKey), desc(c.id))
    .limit(query.limit + 1);
  const hasMore = rows.length > query.limit;
  const page = rows.slice(0, query.limit);
  const last = page.at(-1);
  return {
    data: await toChannelDtos(ctx.db, org.id, page),
    pageInfo: {
      hasMore,
      nextCursor: hasMore && last ? encodeCursor({ k: last.activity, id: last.channel.id }) : null,
    },
  };
}

/** Public channels the caller has not joined (by name). Guests cannot browse (empty list). */
export async function browseChannels(
  ctx: AppContext,
  org: OrgContext,
  query: { q?: string; includeArchived?: boolean; cursor?: string; limit: number },
): Promise<Page<Channel>> {
  const userId = org.subject.userId;
  const probe = channelCtxOf({ type: 'public', archivedAt: null, createdById: null }, null, userId);
  if (!allowed(org, 'read', { kind: 'channel', channel: probe })) {
    return { data: [], pageInfo: { hasMore: false, nextCursor: null } };
  }
  const cursor = decodeCursor(query.cursor);
  const sortName = sql<string>`lower(${c.name})`;
  const rows = await ctx.db
    .select({ ...channelSelection(userId), sortName })
    .from(c)
    .leftJoin(cm, viewerMembershipJoin(userId))
    .where(
      and(
        eq(c.organizationId, org.id),
        eq(c.type, 'public'),
        isNull(cm.userId),
        query.includeArchived ? undefined : isNull(c.archivedAt),
        query.q ? ilike(c.name, `%${escapeLike(query.q)}%`) : undefined,
        cursor && typeof cursor.k === 'string'
          ? or(gt(sortName, cursor.k), and(eq(sortName, cursor.k), gt(c.id, cursor.id)))
          : undefined,
      ),
    )
    .orderBy(sortName, asc(c.id))
    .limit(query.limit + 1);
  const visible = rows.filter((r) =>
    allowed(org, 'read', { kind: 'channel', channel: channelCtxOf(r.channel, null, userId) }),
  );
  const hasMore = rows.length > query.limit;
  const page = visible.slice(0, query.limit);
  const last = rows.slice(0, query.limit).at(-1);
  return {
    data: await toChannelDtos(ctx.db, org.id, page),
    pageInfo: {
      hasMore,
      nextCursor: hasMore && last ? encodeCursor({ k: last.sortName, id: last.channel.id }) : null,
    },
  };
}

export async function getChannel(
  ctx: AppContext,
  org: OrgContext,
  channelId: string,
): Promise<Channel> {
  await readableChannel(ctx.db, org, channelId);
  return channelView(ctx.db, org, channelId);
}

// ----------------------------------------------------------------------------- lifecycle

export async function createChannel(
  ctx: AppContext,
  org: OrgContext,
  input: {
    type: 'public' | 'private';
    name: string;
    topic?: string | null;
    description?: string | null;
    teamId?: string | null;
    memberIds: string[];
  },
): Promise<Channel> {
  const userId = org.subject.userId;
  authorize(org, 'create', { kind: 'channelCollection', channelType: input.type }, 'Channel');
  if (input.teamId) {
    const team = await loadTeam(ctx.db, org, input.teamId);
    authorize(org, 'read', { kind: 'team', team: team.ctx }, 'Team');
  }
  const others = [...new Set(input.memberIds.map((id) => id.toLowerCase()))].filter(
    (id) => id !== userId,
  );
  await assertMembers(ctx.db, org.id, others);
  try {
    const channelId = await inTransaction(ctx, async (tx, hooks) => {
      const [row] = await tx
        .insert(c)
        .values({
          organizationId: org.id,
          type: input.type,
          name: input.name,
          topic: blankToNull(input.topic) ?? null,
          description: blankToNull(input.description) ?? null,
          teamId: input.teamId ?? null,
          createdById: userId,
        })
        .returning({ id: c.id, type: c.type });
      await tx.insert(cm).values([
        { channelId: row!.id, userId, organizationId: org.id, role: 'admin' as const },
        ...others.map((id) => ({
          channelId: row!.id,
          userId: id,
          organizationId: org.id,
          role: 'member' as const,
        })),
      ]);
      hooks.afterCommit(() =>
        ctx.realtime.publish(
          [userId, ...others].map((id) => formatRoom('user', id)),
          {
            type: 'channel.created',
            orgId: org.id,
            actorId: userId,
            data: { channelId: row!.id, type: row!.type },
          },
        ),
      );
      return row!.id;
    });
    return await channelView(ctx.db, org, channelId);
  } catch (err) {
    return nameConflict(err);
  }
}

/**
 * Open (or return) the DM / group DM with exactly these participants plus the caller.
 * Idempotent and race-safe: concurrent opens converge on the unique (org, dm_key) index.
 * Re-opening an existing conversation is a read; starting one needs the create permission.
 */
export async function openDirect(
  ctx: AppContext,
  org: OrgContext,
  userIds: string[],
): Promise<{ channel: Channel; created: boolean }> {
  const me = org.subject.userId;
  const participants = [...new Set([me, ...userIds.map((id) => id.toLowerCase())])];
  const type = directTypeFor(participants.length);
  if (!type) {
    throw new ValidationError('A conversation needs 2 to 9 participants including you', [
      { path: 'body.userIds', message: 'Add at least one other person (at most 8)' },
    ]);
  }
  await assertMembers(ctx.db, org.id, participants);
  const dmKey = dmKeyOf(participants);
  const findExisting = async (db: Executor): Promise<string | undefined> => {
    const [row] = await db
      .select({ id: c.id })
      .from(c)
      .where(and(eq(c.organizationId, org.id), eq(c.dmKey, dmKey)))
      .limit(1);
    return row?.id;
  };

  let channelId = await findExisting(ctx.db);
  let created = false;
  if (!channelId) {
    authorize(org, 'create', { kind: 'channelCollection', channelType: type }, 'Channel');
    const result = await inTransaction(ctx, async (tx, hooks) => {
      const [row] = await tx
        .insert(c)
        .values({ organizationId: org.id, type, dmKey, createdById: me })
        // Only the partial unique index channels_org_dm_key can conflict here.
        .onConflictDoNothing()
        .returning({ id: c.id });
      if (!row) {
        // A concurrent open committed first; READ COMMITTED gives this statement a fresh
        // snapshot that includes it (and its participant rows, written in the same tx).
        const id = await findExisting(tx);
        if (!id) throw new ConflictError('The conversation changed concurrently, please retry');
        return { id, created: false };
      }
      await tx.insert(cm).values(
        participants.map((id) => ({
          channelId: row.id,
          userId: id,
          organizationId: org.id,
          role: 'member' as const,
        })),
      );
      hooks.afterCommit(() =>
        ctx.realtime.publish(
          participants.map((id) => formatRoom('user', id)),
          {
            type: 'channel.created',
            orgId: org.id,
            actorId: me,
            data: { channelId: row.id, type },
          },
        ),
      );
      return { id: row.id, created: true };
    });
    channelId = result.id;
    created = result.created;
  }
  await readableChannel(ctx.db, org, channelId);
  return { channel: await channelView(ctx.db, org, channelId), created };
}

export async function updateChannel(
  ctx: AppContext,
  org: OrgContext,
  channelId: string,
  input: { name?: string | null; topic?: string | null; description?: string | null },
): Promise<Channel> {
  const access = await readableChannel(ctx.db, org, channelId);
  assertNotArchived(access.channel);
  authorize(org, 'update', access.resource, 'Channel');
  if (input.name === null && access.channel.type !== 'group_dm') {
    throw new ValidationError('Channel name is required', [
      { path: 'body.name', message: 'Required' },
    ]);
  }
  const patch = {
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.topic !== undefined ? { topic: blankToNull(input.topic) ?? null } : {}),
    ...(input.description !== undefined
      ? { description: blankToNull(input.description) ?? null }
      : {}),
  };
  try {
    await inTransaction(ctx, async (tx, hooks) => {
      const rows = await tx
        .update(c)
        .set(patch)
        .where(and(eq(c.id, channelId), eq(c.organizationId, org.id), isNull(c.archivedAt)))
        .returning({ id: c.id });
      if (rows.length === 0) throw unprocessable('Channel is archived', 'archived');
      hooks.afterCommit(() =>
        ctx.realtime.publish([formatRoom('channel', channelId)], {
          type: 'channel.updated',
          orgId: org.id,
          actorId: org.subject.userId,
          data: { channelId, ...patch },
        }),
      );
    });
  } catch (err) {
    nameConflict(err);
  }
  return channelView(ctx.db, org, channelId);
}

export async function setArchived(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  channelId: string,
  archived: boolean,
  meta: RequestMeta,
): Promise<Channel> {
  const access = await readableChannel(ctx.db, org, channelId);
  authorize(org, 'delete', access.resource, 'Channel');
  try {
    await inTransaction(ctx, async (tx, hooks) => {
      const rows = await tx
        .update(c)
        .set({ archivedAt: archived ? ctx.clock.now() : null })
        .where(
          and(
            eq(c.id, channelId),
            eq(c.organizationId, org.id),
            archived ? isNull(c.archivedAt) : sql`${c.archivedAt} IS NOT NULL`,
          ),
        )
        .returning({ id: c.id });
      if (rows.length === 0) return; // already in the requested state (idempotent)
      await recordAudit(tx, {
        organizationId: org.id,
        actor,
        action: archived ? 'channel.archived' : 'channel.unarchived',
        targetType: 'channel',
        targetId: channelId,
        metadata: { name: access.channel.name, type: access.channel.type },
        request: meta,
      });
      hooks.afterCommit(() =>
        ctx.realtime.publish([formatRoom('channel', channelId)], {
          type: archived ? 'channel.archived' : 'channel.unarchived',
          orgId: org.id,
          actorId: org.subject.userId,
          data: { channelId },
        }),
      );
    });
  } catch (err) {
    // Unarchiving collides with a live channel that took the name meanwhile.
    if (isUniqueViolation(err, 'channels_org_name_key'))
      throw new ConflictError(`${NAME_TAKEN}; rename it before unarchiving`, 'already_exists');
    throw err;
  }
  return channelView(ctx.db, org, channelId);
}

// ---------------------------------------------------------------------------- membership

export async function joinChannel(
  ctx: AppContext,
  org: OrgContext,
  channelId: string,
): Promise<Channel> {
  const userId = org.subject.userId;
  const { channel, ctx: chCtx } = await loadChannel(ctx.db, org, channelId);
  authorize(org, 'join', { kind: 'channel', channel: chCtx }, 'Channel');
  await inTransaction(ctx, async (tx, hooks) => {
    const inserted = await tx
      .insert(cm)
      .values({
        channelId,
        userId,
        organizationId: org.id,
        role: 'member',
        // Joining starts "caught up": history is browsable but not unread.
        lastReadSeq: sql`(SELECT ${c.lastMessageSeq} FROM ${c} WHERE ${c.id} = ${channel.id})`,
      })
      .onConflictDoNothing()
      .returning({ userId: cm.userId });
    if (inserted.length > 0) {
      hooks.afterCommit(() =>
        ctx.realtime.publish([formatRoom('channel', channelId), formatRoom('user', userId)], {
          type: 'channel.member_joined',
          orgId: org.id,
          actorId: userId,
          data: { channelId, userId },
        }),
      );
    }
  });
  return channelView(ctx.db, org, channelId);
}

/** Lock the channel row: serializes membership changes that check member counts. */
async function lockChannel(tx: Executor, orgId: string, channelId: string): Promise<void> {
  await tx
    .select({ id: c.id })
    .from(c)
    .where(and(eq(c.id, channelId), eq(c.organizationId, orgId)))
    .for('update');
}

export async function leaveChannel(
  ctx: AppContext,
  org: OrgContext,
  channelId: string,
): Promise<void> {
  const userId = org.subject.userId;
  await inTransaction(ctx, async (tx, hooks) => {
    await lockChannel(tx, org.id, channelId);
    const access = await readableChannel(tx, org, channelId);
    if (isDirect(access.channel.type))
      throw unprocessable('You cannot leave a direct conversation', 'direct_conversation');
    if (!access.ctx.isChannelMember)
      throw unprocessable('You are not a member of this channel', 'not_a_member');
    if (access.channel.type === 'private') {
      const [n] = await tx.select({ n: count() }).from(cm).where(eq(cm.channelId, channelId));
      if (Number(n?.n ?? 0) <= 1)
        throw unprocessable(
          'You are the last member of this private channel; archive it instead',
          'last_member',
        );
    }
    await tx.delete(cm).where(and(eq(cm.channelId, channelId), eq(cm.userId, userId)));
    hooks.afterCommit(async () => {
      await ctx.realtime.publish([formatRoom('channel', channelId), formatRoom('user', userId)], {
        type: 'channel.member_left',
        orgId: org.id,
        actorId: userId,
        data: { channelId, userId },
      });
      await ctx.realtime.control({ type: 'revalidate', userId, orgId: org.id });
    });
  });
}

/**
 * Channel admins / org admins manage membership of private channels; in public channels any
 * member who can post may also add people. DMs have a fixed participant set.
 */
function authorizeMembershipManagement(org: OrgContext, access: ChannelAccess, adding: boolean) {
  if (isDirect(access.channel.type))
    throw unprocessable(
      'Direct conversations have a fixed set of participants; start a new conversation instead',
      'direct_conversation',
    );
  assertNotArchived(access.channel);
  if (adding && access.channel.type === 'public' && allowed(org, 'comment', access.resource))
    return;
  authorize(org, 'administer', access.resource, 'Channel');
}

async function memberDtos(
  db: Executor,
  orgId: string,
  channelId: string,
  userIds?: readonly string[],
  page?: { cursor: { k: string; id: string } | null; limit: number },
) {
  const sortName = sql<string>`lower(${schema.users.name})`;
  return db
    .select({
      userId: cm.userId,
      name: schema.users.name,
      avatarUrl: schema.users.avatarUrl,
      role: cm.role,
      orgRole: schema.memberships.role,
      joinedAt: cm.joinedAt,
      sortName,
    })
    .from(cm)
    .innerJoin(schema.users, eq(schema.users.id, cm.userId))
    .leftJoin(
      schema.memberships,
      and(eq(schema.memberships.userId, cm.userId), eq(schema.memberships.organizationId, orgId)),
    )
    .where(
      and(
        eq(cm.channelId, channelId),
        eq(cm.organizationId, orgId),
        userIds ? inArray(cm.userId, [...userIds]) : undefined,
        page?.cursor
          ? or(
              gt(sortName, page.cursor.k),
              and(eq(sortName, page.cursor.k), gt(cm.userId, page.cursor.id)),
            )
          : undefined,
      ),
    )
    .orderBy(sortName, asc(cm.userId))
    .limit(page ? page.limit + 1 : 1000);
}

function toMemberDto(r: Awaited<ReturnType<typeof memberDtos>>[number]): ChannelMember {
  return {
    userId: r.userId,
    name: r.name,
    avatarUrl: r.avatarUrl,
    role: r.role,
    orgRole: r.orgRole,
    joinedAt: r.joinedAt.toISOString(),
  };
}

export async function listChannelMembers(
  ctx: AppContext,
  org: OrgContext,
  channelId: string,
  query: { cursor?: string; limit: number },
): Promise<Page<ChannelMember>> {
  await readableChannel(ctx.db, org, channelId);
  const cursor = decodeCursor(query.cursor);
  const rows = await memberDtos(ctx.db, org.id, channelId, undefined, {
    cursor: cursor && typeof cursor.k === 'string' ? { k: cursor.k, id: cursor.id } : null,
    limit: query.limit,
  });
  const hasMore = rows.length > query.limit;
  const page = rows.slice(0, query.limit);
  const last = page.at(-1);
  return {
    data: page.map(toMemberDto),
    pageInfo: {
      hasMore,
      nextCursor: hasMore && last ? encodeCursor({ k: last.sortName, id: last.userId }) : null,
    },
  };
}

export async function addChannelMembers(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  channelId: string,
  userIds: string[],
  meta: RequestMeta,
): Promise<ChannelMember[]> {
  const ids = [...new Set(userIds.map((id) => id.toLowerCase()))];
  const added = await inTransaction(ctx, async (tx, hooks) => {
    const access = await readableChannel(tx, org, channelId);
    authorizeMembershipManagement(org, access, true);
    // Targets must be live org members. Guests and viewers are only ever added explicitly, here.
    const live = await tx
      .select({ userId: schema.memberships.userId })
      .from(schema.memberships)
      .innerJoin(schema.users, eq(schema.users.id, schema.memberships.userId))
      .where(
        and(
          eq(schema.memberships.organizationId, org.id),
          inArray(schema.memberships.userId, ids),
          isNull(schema.users.deletedAt),
        ),
      );
    if (live.length !== ids.length) throw new NotFoundError('User');
    const inserted = await tx
      .insert(cm)
      .values(
        ids.map((id) => ({
          channelId,
          userId: id,
          organizationId: org.id,
          role: 'member' as const,
          lastReadSeq: access.channel.lastMessageSeq,
        })),
      )
      .onConflictDoNothing()
      .returning({ userId: cm.userId });
    const newIds = inserted.map((r) => r.userId);
    if (newIds.length > 0) {
      await recordAudit(tx, {
        organizationId: org.id,
        actor,
        action: 'channel.member_added',
        targetType: 'channel',
        targetId: channelId,
        metadata: { userIds: newIds, channelType: access.channel.type },
        request: meta,
      });
      hooks.afterCommit(() =>
        ctx.realtime.publish(
          [formatRoom('channel', channelId), ...newIds.map((id) => formatRoom('user', id))],
          {
            type: 'channel.member_added',
            orgId: org.id,
            actorId: org.subject.userId,
            data: { channelId, userIds: newIds },
          },
        ),
      );
    }
    return ids;
  });
  return (await memberDtos(ctx.db, org.id, channelId, added)).map(toMemberDto);
}

export async function removeChannelMember(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  channelId: string,
  userId: string,
  meta: RequestMeta,
): Promise<void> {
  if (userId.toLowerCase() === org.subject.userId) return leaveChannel(ctx, org, channelId);
  await inTransaction(ctx, async (tx, hooks) => {
    await lockChannel(tx, org.id, channelId);
    const access = await readableChannel(tx, org, channelId);
    authorizeMembershipManagement(org, access, false);
    const removed = await tx
      .delete(cm)
      .where(and(eq(cm.channelId, channelId), eq(cm.userId, userId), eq(cm.organizationId, org.id)))
      .returning({ userId: cm.userId });
    if (removed.length === 0) throw new NotFoundError('Channel member');
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'channel.member_removed',
      targetType: 'channel',
      targetId: channelId,
      metadata: { userId, channelType: access.channel.type },
      request: meta,
    });
    hooks.afterCommit(async () => {
      await ctx.realtime.publish([formatRoom('channel', channelId), formatRoom('user', userId)], {
        type: 'channel.member_removed',
        orgId: org.id,
        actorId: org.subject.userId,
        data: { channelId, userId },
      });
      // Drop the removed user's live subscription to the channel room.
      await ctx.realtime.control({ type: 'revalidate', userId, orgId: org.id });
    });
  });
}

export async function setChannelMemberRole(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  channelId: string,
  userId: string,
  role: 'admin' | 'member',
  meta: RequestMeta,
): Promise<ChannelMember> {
  await inTransaction(ctx, async (tx, hooks) => {
    const access = await readableChannel(tx, org, channelId);
    authorizeMembershipManagement(org, access, false);
    const [target] = await tx
      .select({ role: cm.role, orgRole: schema.memberships.role })
      .from(cm)
      .leftJoin(
        schema.memberships,
        and(
          eq(schema.memberships.userId, cm.userId),
          eq(schema.memberships.organizationId, org.id),
        ),
      )
      .where(and(eq(cm.channelId, channelId), eq(cm.userId, userId), eq(cm.organizationId, org.id)))
      .for('update', { of: cm })
      .limit(1);
    if (!target) throw new NotFoundError('Channel member');
    if (
      role === 'admin' &&
      (target.orgRole === null || ['guest', 'viewer'].includes(target.orgRole))
    )
      throw unprocessable('Guests and viewers cannot be channel admins', 'invalid_target');
    if (target.role === role) return;
    await tx
      .update(cm)
      .set({ role })
      .where(and(eq(cm.channelId, channelId), eq(cm.userId, userId)));
    await recordAudit(tx, {
      organizationId: org.id,
      actor,
      action: 'channel.member_role_changed',
      targetType: 'channel',
      targetId: channelId,
      metadata: { userId, from: target.role, to: role },
      request: meta,
    });
    hooks.afterCommit(() =>
      ctx.realtime.publish([formatRoom('channel', channelId)], {
        type: 'channel.member_updated',
        orgId: org.id,
        actorId: org.subject.userId,
        data: { channelId, userId, role },
      }),
    );
  });
  const [row] = await memberDtos(ctx.db, org.id, channelId, [userId]);
  return toMemberDto(row!);
}

export async function setMuted(
  ctx: AppContext,
  org: OrgContext,
  channelId: string,
  muted: boolean,
): Promise<Channel> {
  const userId = org.subject.userId;
  const access = await readableChannel(ctx.db, org, channelId);
  if (!access.ctx.isChannelMember)
    throw unprocessable('Join the channel to change notification settings', 'not_a_member');
  await inTransaction(ctx, async (tx, hooks) => {
    await tx
      .update(cm)
      .set({ muted })
      .where(and(eq(cm.channelId, channelId), eq(cm.userId, userId)));
    hooks.afterCommit(() =>
      ctx.realtime.publish([formatRoom('user', userId)], {
        type: 'channel.member_updated',
        orgId: org.id,
        actorId: userId,
        data: { channelId, userId, muted },
      }),
    );
  });
  return channelView(ctx.db, org, channelId);
}

// ---------------------------------------------------------------------------- read state

export async function markRead(
  ctx: AppContext,
  org: OrgContext,
  channelId: string,
  seq: number | undefined,
) {
  const userId = org.subject.userId;
  return inTransaction(ctx, async (tx, hooks) => {
    const access = await readableChannel(tx, org, channelId);
    if (!access.ctx.isChannelMember)
      throw unprocessable('Join the channel to track read state', 'not_a_member');
    const head = sql`(SELECT ${c.lastMessageSeq} FROM ${c} WHERE ${c.id} = ${channelId})`;
    const target = seq === undefined ? head : sql`LEAST(${seq}::bigint, ${head})`;
    // Monotonic: a stale tab can never move the marker backwards.
    await tx
      .update(cm)
      .set({
        lastReadSeq: sql`GREATEST(${cm.lastReadSeq}, ${target})`,
        lastReadAt: ctx.clock.now(),
      })
      .where(and(eq(cm.channelId, channelId), eq(cm.userId, userId)));
    const state = await readStateOf(tx, org, channelId);
    const dto = {
      channelId,
      lastReadSeq: state.lastReadSeq,
      lastReadAt: state.lastReadAt?.toISOString() ?? null,
      unreadCount: state.unreadCount,
      mentionCount: state.mentionCount,
    };
    // Other tabs / devices of the same user update their badges.
    hooks.afterCommit(() =>
      ctx.realtime.publish([formatRoom('user', userId)], {
        type: 'channel.read',
        orgId: org.id,
        actorId: userId,
        data: dto,
      }),
    );
    return dto;
  });
}

export async function markAllRead(ctx: AppContext, org: OrgContext): Promise<string[]> {
  const userId = org.subject.userId;
  return inTransaction(ctx, async (tx, hooks) => {
    const rows = await tx
      .update(cm)
      .set({ lastReadSeq: sql`${c.lastMessageSeq}`, lastReadAt: ctx.clock.now() })
      .from(c)
      .where(
        and(
          eq(c.id, cm.channelId),
          eq(c.organizationId, org.id),
          eq(cm.organizationId, org.id),
          eq(cm.userId, userId),
          lt(cm.lastReadSeq, c.lastMessageSeq),
        ),
      )
      .returning({ channelId: cm.channelId });
    const channelIds = rows.map((r) => r.channelId);
    hooks.afterCommit(() =>
      ctx.realtime.publish([formatRoom('user', userId)], {
        type: 'channel.read',
        orgId: org.id,
        actorId: userId,
        data: { all: true, channelIds },
      }),
    );
    return channelIds;
  });
}
