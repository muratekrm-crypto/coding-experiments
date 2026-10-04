import { isUniqueViolation, Prisma, type DbOrTx } from '@nexus/db';
import { extractMessageMentions, type ChannelType } from '@nexus/shared';
import type { ChannelAttrs } from '@nexus/shared/authz';
import type { ChannelDto, MessageDto } from '@nexus/shared/schemas';
import { assertCan, channelAttrs, channelVisibilityWhere } from '../authz.js';
import type { OrgContext } from '../context.js';
import type { CoreDeps } from '../deps.js';
import { ConflictError, NotFoundError, ValidationError } from '../errors.js';
import { realtimeEvent, recordEvent, transact, type UnitOfWork } from '../events.js';
import {
  iso,
  isoOrNull,
  summarizeReactions,
  userSummary,
  USER_SUMMARY_SELECT,
} from '../presenters.js';
import { enforceRateLimit, RATE_LIMITS } from '../rate-limit.js';
import { claimAttachments } from './attachments.js';
import { audit } from './audit.js';

/*
 * Chat: channels (public/private), direct messages, threads, reactions, pins and read
 * markers.
 *
 * Ordering: every message gets a per-channel sequence number allocated by incrementing
 * `channels.message_seq` under the channel row lock, so seq is gap-tolerant but strictly
 * increasing in commit order. Clients use it for catch-up (`after=<seq>`) and for the
 * read marker, which only ever moves forward.
 *
 * Idempotency: sends carry a client-generated id; (channel, author, clientMessageId) is
 * unique, so a retried send returns the original message instead of duplicating it.
 */

/** Unread/mention counts are capped: the UI shows "99+" and the query stays bounded. */
const COUNT_CAP = 100;

const CHANNEL_CORE_SELECT = {
  id: true,
  type: true,
  name: true,
  archivedAt: true,
  messageSeq: true,
} as const;

export interface LoadedChannel {
  channel: {
    id: string;
    type: ChannelType;
    name: string | null;
    archivedAt: Date | null;
    messageSeq: number;
  };
  membership: { role: 'OWNER' | 'MEMBER'; lastReadSeq: number } | null;
  attrs: ChannelAttrs;
}

/** Loads a channel in the caller's organization and enforces read access. */
export async function loadChannel(
  db: DbOrTx,
  ctx: OrgContext,
  channelId: string,
): Promise<LoadedChannel> {
  const channel = await db.channel.findFirst({
    where: { id: channelId, organizationId: ctx.orgId },
    select: {
      ...CHANNEL_CORE_SELECT,
      members: {
        where: { userId: ctx.principal.userId },
        select: { role: true, lastReadSeq: true },
      },
    },
  });
  if (!channel) throw new NotFoundError('Channel');
  const membership = channel.members[0] ?? null;
  const attrs = channelAttrs(channel, membership);
  assertCan(ctx.principal, 'read', { kind: 'channel', channel: attrs }, 'Channel');
  const { members: _members, ...core } = channel;
  return { channel: core, membership, attrs };
}

async function assertOrgMembers(
  db: DbOrTx,
  orgId: string,
  userIds: readonly string[],
  field: string,
): Promise<void> {
  if (userIds.length === 0) return;
  const count = await db.membership.count({
    where: { organizationId: orgId, userId: { in: [...userIds] } },
  });
  if (count !== userIds.length)
    throw new ValidationError('Unknown user', [
      { path: [field], message: 'All users must be members of this organization' },
    ]);
}

// ---------------------------------------------------------------------------
// Channel DTOs (batched: one query for the rows + counts, one for DM participants)
// ---------------------------------------------------------------------------

interface ChannelRow {
  id: string;
  type: ChannelType;
  name: string | null;
  topic: string | null;
  description: string | null;
  message_seq: number;
  last_message_at: Date | null;
  archived_at: Date | null;
  created_at: Date;
  member_role: 'OWNER' | 'MEMBER' | null;
  last_read_seq: number | null;
  member_count: number;
  unread_count: number;
  mention_count: number;
}

async function channelDtos(
  db: DbOrTx,
  ctx: OrgContext,
  ids: readonly string[],
): Promise<ChannelDto[]> {
  if (ids.length === 0) return [];
  const me = ctx.principal.userId;
  const rows = await db.$queryRaw<ChannelRow[]>(Prisma.sql`
    SELECT c.id, c.type::text AS type, c.name, c.topic, c.description, c.message_seq, c.last_message_at, c.archived_at, c.created_at,
           m.role::text AS member_role, m.last_read_seq,
           (SELECT count(*)::int FROM channel_members cm WHERE cm.channel_id = c.id) AS member_count,
           CASE WHEN m.id IS NULL THEN 0 ELSE (
             SELECT count(*)::int FROM (
               SELECT 1 FROM messages x
                WHERE x.channel_id = c.id AND x.seq > m.last_read_seq AND x.parent_id IS NULL
                  AND x.deleted_at IS NULL AND x.author_id IS DISTINCT FROM ${me}::uuid
                LIMIT ${COUNT_CAP}) u) END AS unread_count,
           CASE WHEN m.id IS NULL THEN 0 ELSE (
             SELECT count(*)::int FROM (
               SELECT 1 FROM messages x
                WHERE x.channel_id = c.id AND x.seq > m.last_read_seq AND x.deleted_at IS NULL
                  AND ${me}::uuid = ANY (x.mentions)
                LIMIT ${COUNT_CAP}) u) END AS mention_count
      FROM channels c
      LEFT JOIN channel_members m ON m.channel_id = c.id AND m.user_id = ${me}::uuid
     WHERE c.organization_id = ${ctx.orgId}::uuid AND c.id = ANY (${[...ids]}::uuid[])`);

  const directIds = rows.filter((r) => r.type === 'DM' || r.type === 'GROUP_DM').map((r) => r.id);
  const participants = new Map<string, { id: string; name: string; avatarUrl: string | null }[]>();
  if (directIds.length > 0) {
    const members = await db.channelMember.findMany({
      where: { channelId: { in: directIds } },
      orderBy: { joinedAt: 'asc' },
      select: {
        channelId: true,
        membership: { select: { user: { select: USER_SUMMARY_SELECT } } },
      },
    });
    for (const m of members) {
      const list = participants.get(m.channelId) ?? [];
      list.push(m.membership.user);
      participants.set(m.channelId, list);
    }
  }

  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id) => {
    const r = byId.get(id);
    if (!r) return [];
    const people = participants.get(r.id) ?? [];
    // Other participants; a self-DM (notes to self) shows the viewer.
    const others = people.filter((u) => u.id !== me);
    return [
      {
        id: r.id,
        type: r.type,
        name: r.name,
        participants: (others.length > 0 ? others : people).map(
          (u) => userSummary(u) as NonNullable<ReturnType<typeof userSummary>>,
        ),
        topic: r.topic,
        description: r.description,
        isMember: r.member_role !== null,
        memberCount: r.member_count,
        lastMessageAt: isoOrNull(r.last_message_at),
        lastSeq: r.message_seq,
        lastReadSeq: r.last_read_seq ?? 0,
        unreadCount: r.unread_count,
        mentionCount: r.mention_count,
        archivedAt: isoOrNull(r.archived_at),
        createdAt: iso(r.created_at),
        viewerChannelRole: r.member_role,
      },
    ];
  });
}

export async function getChannel(
  deps: CoreDeps,
  ctx: OrgContext,
  channelId: string,
): Promise<ChannelDto> {
  await loadChannel(deps.db, ctx, channelId);
  const [dto] = await channelDtos(deps.db, ctx, [channelId]);
  if (!dto) throw new NotFoundError('Channel');
  return dto;
}

/**
 * Without `browse`: the viewer's channels and DMs, most recently active first.
 * With `browse`: public channels the viewer can see (to discover and join).
 */
export async function listChannels(
  deps: CoreDeps,
  ctx: OrgContext,
  q: { browse: boolean; includeArchived: boolean },
): Promise<ChannelDto[]> {
  const archived = q.includeArchived ? {} : { archivedAt: null };
  const where: Prisma.ChannelWhereInput = q.browse
    ? { AND: [channelVisibilityWhere(ctx.principal), { type: 'PUBLIC' }, archived] }
    : {
        organizationId: ctx.orgId,
        members: { some: { userId: ctx.principal.userId } },
        ...archived,
      };
  const rows = await deps.db.channel.findMany({
    where,
    orderBy: q.browse
      ? [{ nameKey: 'asc' }]
      : [{ lastMessageAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
    take: 500,
    select: { id: true },
  });
  return channelDtos(
    deps.db,
    ctx,
    rows.map((r) => r.id),
  );
}

function publishMembershipChange(
  deps: CoreDeps,
  ctx: OrgContext,
  uow: UnitOfWork,
  channelId: string,
  userIds: readonly string[],
  change: 'joined' | 'left',
): void {
  const now = deps.now();
  uow.afterCommit(async () => {
    await deps.realtime.publish(
      `channel:${channelId}`,
      realtimeEvent(
        'channel.members_changed',
        ctx.orgId,
        ctx.actor.userId,
        { channelId, userIds, change },
        now,
      ),
    );
    for (const userId of userIds) {
      await deps.realtime.publish(
        `user:${userId}`,
        realtimeEvent(
          'channel.membership_changed',
          ctx.orgId,
          ctx.actor.userId,
          { channelId, change },
          now,
        ),
      );
    }
    // Live subscriptions to private channels must be re-authorized for people who left.
    if (change === 'left')
      await deps.realtime.control({
        type: 'authz.changed',
        orgId: ctx.orgId,
        userIds: [...userIds],
      });
  });
}

export async function createChannel(
  deps: CoreDeps,
  ctx: OrgContext,
  input: {
    name: string;
    type: 'PUBLIC' | 'PRIVATE';
    topic?: string | undefined;
    description?: string | undefined;
    memberIds: string[];
  },
): Promise<ChannelDto> {
  assertCan(ctx.principal, 'create', { kind: 'channel', channelType: input.type }, 'Channel');
  const me = ctx.principal.userId;
  const memberIds = [...new Set(input.memberIds.map((id) => id.toLowerCase()))].filter(
    (id) => id !== me,
  );
  await assertOrgMembers(deps.db, ctx.orgId, memberIds, 'memberIds');
  try {
    const id = await transact(deps.db, async (tx, uow) => {
      const channel = await tx.channel.create({
        data: {
          organizationId: ctx.orgId,
          type: input.type,
          name: input.name,
          nameKey: input.name.toLowerCase(),
          topic: input.topic ?? null,
          description: input.description ?? null,
          createdById: me,
        },
        select: { id: true },
      });
      await tx.channelMember.createMany({
        data: [
          { organizationId: ctx.orgId, channelId: channel.id, userId: me, role: 'OWNER' as const },
          ...memberIds.map((userId) => ({
            organizationId: ctx.orgId,
            channelId: channel.id,
            userId,
            role: 'MEMBER' as const,
          })),
        ],
      });
      await recordEvent(tx, ctx.orgId, ctx.actor, {
        type: 'channel.created',
        entityType: 'channel',
        entityId: channel.id,
        payload: { channelId: channel.id, name: input.name, type: input.type },
      });
      if (input.type === 'PUBLIC') {
        const event = realtimeEvent(
          'channel.created',
          ctx.orgId,
          me,
          { channelId: channel.id },
          deps.now(),
        );
        uow.afterCommit(() => deps.realtime.publish(`org:${ctx.orgId}`, event));
      }
      publishMembershipChange(deps, ctx, uow, channel.id, [me, ...memberIds], 'joined');
      return channel.id;
    });
    return getChannel(deps, ctx, id);
  } catch (err) {
    if (isUniqueViolation(err))
      throw new ConflictError('A channel with this name already exists', { field: 'name' });
    throw err;
  }
}

/** Opens (or returns the existing) DM / group DM with exactly these participants. */
export async function openDirectMessage(
  deps: CoreDeps,
  ctx: OrgContext,
  input: { userIds: string[] },
): Promise<ChannelDto> {
  const me = ctx.principal.userId;
  const participants = [...new Set([me, ...input.userIds.map((id) => id.toLowerCase())])].sort();
  if (participants.length > 9)
    throw ValidationError.field('userIds', 'Group conversations are limited to 9 people');
  const type: ChannelType = participants.length <= 2 ? 'DM' : 'GROUP_DM';
  assertCan(ctx.principal, 'create', { kind: 'channel', channelType: type }, 'Channel');
  await assertOrgMembers(deps.db, ctx.orgId, participants, 'userIds');
  const dmKey = participants.join(':');
  const find = () =>
    deps.db.channel.findUnique({
      where: { organizationId_dmKey: { organizationId: ctx.orgId, dmKey } },
      select: { id: true },
    });
  const existing = await find();
  if (existing) return getChannel(deps, ctx, existing.id);
  try {
    const id = await transact(deps.db, async (tx, uow) => {
      const channel = await tx.channel.create({
        data: { organizationId: ctx.orgId, type, dmKey, createdById: me },
        select: { id: true },
      });
      await tx.channelMember.createMany({
        data: participants.map((userId) => ({
          organizationId: ctx.orgId,
          channelId: channel.id,
          userId,
          role: 'MEMBER' as const,
        })),
      });
      publishMembershipChange(deps, ctx, uow, channel.id, participants, 'joined');
      return channel.id;
    });
    return getChannel(deps, ctx, id);
  } catch (err) {
    // A concurrent request created the same conversation: converge on it.
    if (isUniqueViolation(err)) {
      const winner = await find();
      if (winner) return getChannel(deps, ctx, winner.id);
    }
    throw err;
  }
}

export async function updateChannel(
  deps: CoreDeps,
  ctx: OrgContext,
  channelId: string,
  input: {
    name?: string | undefined;
    topic?: string | null | undefined;
    description?: string | null | undefined;
  },
): Promise<ChannelDto> {
  const { attrs } = await loadChannel(deps.db, ctx, channelId);
  assertCan(ctx.principal, 'update', { kind: 'channel', channel: attrs }, 'Channel');
  const data: Prisma.ChannelUpdateInput = {};
  if (input.name !== undefined)
    Object.assign(data, { name: input.name, nameKey: input.name.toLowerCase() });
  if (input.topic !== undefined) data.topic = input.topic;
  if (input.description !== undefined) data.description = input.description;
  try {
    await transact(deps.db, async (tx, uow) => {
      await tx.channel.update({ where: { id: channelId }, data });
      await recordEvent(tx, ctx.orgId, ctx.actor, {
        type: 'channel.updated',
        entityType: 'channel',
        entityId: channelId,
        payload: { channelId, fields: Object.keys(input) },
      });
      const event = realtimeEvent(
        'channel.updated',
        ctx.orgId,
        ctx.actor.userId,
        { channelId, ...input },
        deps.now(),
      );
      uow.afterCommit(() => deps.realtime.publish(`channel:${channelId}`, event));
    });
  } catch (err) {
    if (isUniqueViolation(err))
      throw new ConflictError('A channel with this name already exists', { field: 'name' });
    throw err;
  }
  return getChannel(deps, ctx, channelId);
}

export async function setChannelArchived(
  deps: CoreDeps,
  ctx: OrgContext,
  channelId: string,
  archived: boolean,
): Promise<ChannelDto> {
  const { attrs } = await loadChannel(deps.db, ctx, channelId);
  assertCan(ctx.principal, 'administer', { kind: 'channel', channel: attrs }, 'Channel');
  await transact(deps.db, async (tx, uow) => {
    await tx.channel.update({
      where: { id: channelId },
      data: { archivedAt: archived ? deps.now() : null },
    });
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: archived ? 'channel.archived' : 'channel.unarchived',
      entityType: 'channel',
      entityId: channelId,
      payload: { channelId },
    });
    const event = realtimeEvent(
      'channel.updated',
      ctx.orgId,
      ctx.actor.userId,
      { channelId, archived },
      deps.now(),
    );
    uow.afterCommit(() => deps.realtime.publish(`channel:${channelId}`, event));
  });
  return getChannel(deps, ctx, channelId);
}

/** Permanently deletes a channel and its history (owners and org admins). */
export async function deleteChannel(
  deps: CoreDeps,
  ctx: OrgContext,
  channelId: string,
): Promise<void> {
  const { channel, attrs } = await loadChannel(deps.db, ctx, channelId);
  assertCan(ctx.principal, 'delete', { kind: 'channel', channel: attrs }, 'Channel');
  await transact(deps.db, async (tx, uow) => {
    const members = await tx.channelMember.findMany({
      where: { channelId },
      select: { userId: true },
    });
    await tx.channel.delete({ where: { id: channelId } });
    await tx.searchDocument.deleteMany({ where: { organizationId: ctx.orgId, channelId } });
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'channel.deleted',
      targetType: 'channel',
      targetId: channelId,
      metadata: { name: channel.name, type: channel.type },
    });
    const userIds = members.map((m) => m.userId);
    const event = realtimeEvent(
      'channel.deleted',
      ctx.orgId,
      ctx.actor.userId,
      { channelId },
      deps.now(),
    );
    uow.afterCommit(async () => {
      await deps.realtime.publish(`channel:${channelId}`, event);
      for (const userId of userIds)
        await deps.realtime.publish(
          `user:${userId}`,
          realtimeEvent(
            'channel.membership_changed',
            ctx.orgId,
            ctx.actor.userId,
            { channelId, change: 'left' },
            deps.now(),
          ),
        );
      await deps.realtime.control({ type: 'authz.changed', orgId: ctx.orgId, userIds });
    });
  });
}

export async function joinChannel(
  deps: CoreDeps,
  ctx: OrgContext,
  channelId: string,
): Promise<ChannelDto> {
  const { attrs, membership } = await loadChannel(deps.db, ctx, channelId);
  if (membership) return getChannel(deps, ctx, channelId);
  assertCan(ctx.principal, 'join', { kind: 'channel', channel: attrs }, 'Channel');
  await transact(deps.db, async (tx, uow) => {
    const res = await tx.channelMember.createMany({
      data: [{ organizationId: ctx.orgId, channelId, userId: ctx.principal.userId }],
      skipDuplicates: true,
    });
    if (res.count > 0)
      publishMembershipChange(deps, ctx, uow, channelId, [ctx.principal.userId], 'joined');
  });
  return getChannel(deps, ctx, channelId);
}

export async function addChannelMembers(
  deps: CoreDeps,
  ctx: OrgContext,
  channelId: string,
  userIds: string[],
): Promise<ChannelDto> {
  const { attrs } = await loadChannel(deps.db, ctx, channelId);
  assertCan(ctx.principal, 'update', { kind: 'channel', channel: attrs }, 'Channel');
  const ids = [...new Set(userIds.map((id) => id.toLowerCase()))];
  await assertOrgMembers(deps.db, ctx.orgId, ids, 'userIds');
  await transact(deps.db, async (tx, uow) => {
    const existing = new Set(
      (
        await tx.channelMember.findMany({
          where: { channelId, userId: { in: ids } },
          select: { userId: true },
        })
      ).map((m) => m.userId),
    );
    const added = ids.filter((id) => !existing.has(id));
    if (added.length === 0) return;
    await tx.channelMember.createMany({
      data: added.map((userId) => ({ organizationId: ctx.orgId, channelId, userId })),
      skipDuplicates: true,
    });
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: 'channel.members_added',
      entityType: 'channel',
      entityId: channelId,
      payload: { channelId, userIds: added },
    });
    publishMembershipChange(deps, ctx, uow, channelId, added, 'joined');
  });
  return getChannel(deps, ctx, channelId);
}

/**
 * Removes a member (or the caller, when leaving). Membership changes on a channel are
 * serialized by locking the channel row, so concurrent leaves cannot strand a channel
 * without an owner: the longest-standing remaining member is promoted, and a private
 * channel whose last member leaves is archived.
 */
export async function removeChannelMember(
  deps: CoreDeps,
  ctx: OrgContext,
  channelId: string,
  userId: string,
): Promise<void> {
  const { channel, attrs } = await loadChannel(deps.db, ctx, channelId);
  const self = userId === ctx.principal.userId;
  if (channel.type === 'DM' || channel.type === 'GROUP_DM')
    throw new ConflictError('Members of direct conversations cannot be changed');
  if (!self) assertCan(ctx.principal, 'administer', { kind: 'channel', channel: attrs }, 'Channel');
  await transact(deps.db, async (tx, uow) => {
    await tx.$queryRaw(
      Prisma.sql`SELECT id FROM channels WHERE id = ${channelId}::uuid FOR UPDATE`,
    );
    const target = await tx.channelMember.findUnique({
      where: { channelId_userId: { channelId, userId } },
      select: { id: true, role: true },
    });
    if (!target) {
      if (self) return;
      throw new NotFoundError('Channel member');
    }
    await tx.channelMember.delete({ where: { id: target.id } });
    const remaining = await tx.channelMember.findMany({
      where: { channelId },
      orderBy: [{ joinedAt: 'asc' }, { id: 'asc' }],
      select: { id: true, role: true },
    });
    if (remaining.length === 0) {
      if (channel.type === 'PRIVATE')
        await tx.channel.update({ where: { id: channelId }, data: { archivedAt: deps.now() } });
    } else if (!remaining.some((m) => m.role === 'OWNER')) {
      await tx.channelMember.update({
        where: { id: (remaining[0] as { id: string }).id },
        data: { role: 'OWNER' },
      });
    }
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: 'channel.member_removed',
      entityType: 'channel',
      entityId: channelId,
      payload: { channelId, userId, self },
    });
    publishMembershipChange(deps, ctx, uow, channelId, [userId], 'left');
  });
}

export async function setChannelNotificationLevel(
  deps: CoreDeps,
  ctx: OrgContext,
  channelId: string,
  level: 'ALL' | 'MENTIONS' | 'NONE',
): Promise<void> {
  const { membership } = await loadChannel(deps.db, ctx, channelId);
  if (!membership) throw new ConflictError('Join the channel to change its notification settings');
  await deps.db.channelMember.update({
    where: { channelId_userId: { channelId, userId: ctx.principal.userId } },
    data: { notificationLevel: level },
  });
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

const MESSAGE_SELECT = {
  id: true,
  channelId: true,
  seq: true,
  body: true,
  parentId: true,
  replyCount: true,
  lastReplyAt: true,
  createdAt: true,
  editedAt: true,
  deletedAt: true,
  pinnedAt: true,
  mentions: true,
  clientMessageId: true,
  authorId: true,
  author: { select: USER_SUMMARY_SELECT },
  reactions: {
    select: { emoji: true, userId: true },
    orderBy: [
      { createdAt: 'asc' },
      { id: 'asc' },
    ] as Prisma.MessageReactionOrderByWithRelationInput[],
  },
  attachments: {
    where: { deletedAt: null },
    select: { id: true, filename: true, contentType: true, size: true },
    orderBy: { createdAt: 'asc' as const },
  },
} as const;

type MessageRow = Prisma.MessageGetPayload<{ select: typeof MESSAGE_SELECT }>;

export function messageDto(m: MessageRow): MessageDto {
  const deleted = m.deletedAt !== null;
  return {
    id: m.id,
    channelId: m.channelId,
    seq: m.seq,
    author: userSummary(m.author),
    body: deleted ? null : m.body,
    parentId: m.parentId,
    replyCount: m.replyCount,
    lastReplyAt: isoOrNull(m.lastReplyAt),
    createdAt: iso(m.createdAt),
    editedAt: isoOrNull(m.editedAt),
    deletedAt: isoOrNull(m.deletedAt),
    pinnedAt: deleted ? null : isoOrNull(m.pinnedAt),
    mentions: deleted ? [] : m.mentions,
    reactions: deleted ? [] : summarizeReactions(m.reactions),
    attachments: deleted ? [] : m.attachments,
    clientMessageId: m.clientMessageId,
  };
}

/**
 * Keeps only mentions of people who can read the channel, so a mention can never leak
 * a private conversation through a notification.
 */
async function resolveMentions(
  db: DbOrTx,
  ctx: OrgContext,
  channel: { id: string; type: ChannelType },
  candidates: readonly string[],
): Promise<string[]> {
  if (candidates.length === 0) return [];
  const members = await db.channelMember.findMany({
    where: { channelId: channel.id, userId: { in: [...candidates] } },
    select: { userId: true },
  });
  const allowed = new Set(members.map((m) => m.userId));
  if (channel.type === 'PUBLIC') {
    const orgMembers = await db.membership.findMany({
      where: { organizationId: ctx.orgId, userId: { in: [...candidates] }, role: { not: 'GUEST' } },
      select: { userId: true },
    });
    for (const m of orgMembers) allowed.add(m.userId);
  }
  return candidates.filter((id) => allowed.has(id));
}

export interface MessagePage {
  data: MessageDto[];
  hasMore: boolean;
  /** Thread queries include the root message. */
  root?: MessageDto;
}

export async function listMessages(
  deps: CoreDeps,
  ctx: OrgContext,
  channelId: string,
  q: {
    before?: number | undefined;
    after?: number | undefined;
    threadId?: string | undefined;
    limit: number;
  },
): Promise<MessagePage> {
  await loadChannel(deps.db, ctx, channelId);
  if (q.before !== undefined && q.after !== undefined)
    throw ValidationError.field('before', 'Use either before or after');
  let root: MessageRow | null = null;
  const where: Prisma.MessageWhereInput = { channelId, organizationId: ctx.orgId };
  if (q.threadId) {
    root = await deps.db.message.findFirst({
      where: { id: q.threadId, channelId, organizationId: ctx.orgId, parentId: null },
      select: MESSAGE_SELECT,
    });
    if (!root) throw new NotFoundError('Thread');
    where.parentId = root.id;
  } else {
    where.parentId = null;
    // Deleted messages disappear unless they anchor a thread (then they show as tombstones).
    where.OR = [{ deletedAt: null }, { replyCount: { gt: 0 } }];
  }
  // Threads read top-down from the start; the channel timeline opens at the latest message.
  const ascending = q.after !== undefined || (q.threadId !== undefined && q.before === undefined);
  if (q.after !== undefined) where.seq = { gt: q.after };
  if (q.before !== undefined) where.seq = { lt: q.before };
  const rows = await deps.db.message.findMany({
    where,
    orderBy: { seq: ascending ? 'asc' : 'desc' },
    take: q.limit + 1,
    select: MESSAGE_SELECT,
  });
  const hasMore = rows.length > q.limit;
  const page = rows.slice(0, q.limit);
  if (!ascending) page.reverse();
  return { data: page.map(messageDto), hasMore, ...(root ? { root: messageDto(root) } : {}) };
}

async function loadMessage(deps: CoreDeps, ctx: OrgContext, messageId: string) {
  const message = await deps.db.message.findFirst({
    where: { id: messageId, organizationId: ctx.orgId },
    select: MESSAGE_SELECT,
  });
  if (!message) throw new NotFoundError('Message');
  const loaded = await loadChannel(deps.db, ctx, message.channelId);
  return { message, ...loaded };
}

export async function getMessage(
  deps: CoreDeps,
  ctx: OrgContext,
  messageId: string,
): Promise<MessageDto> {
  const { message } = await loadMessage(deps, ctx, messageId);
  return messageDto(message);
}

async function findByClientId(
  db: DbOrTx,
  channelId: string,
  authorId: string,
  clientMessageId: string,
) {
  return db.message.findFirst({
    where: { channelId, authorId, clientMessageId },
    select: MESSAGE_SELECT,
  });
}

export async function sendMessage(
  deps: CoreDeps,
  ctx: OrgContext,
  channelId: string,
  input: {
    body: string;
    parentId?: string | undefined;
    clientMessageId: string;
    attachmentIds?: string[] | undefined;
  },
): Promise<MessageDto> {
  const { channel, membership, attrs } = await loadChannel(deps.db, ctx, channelId);
  assertCan(ctx.principal, 'create', { kind: 'message', channel: attrs }, 'Message');
  const me = ctx.principal.userId;
  const existing = await findByClientId(deps.db, channelId, me, input.clientMessageId);
  if (existing) return messageDto(existing);
  await enforceRateLimit(deps.rateLimiter, RATE_LIMITS.chatSend, me);
  const mentions = await resolveMentions(deps.db, ctx, channel, extractMessageMentions(input.body));
  const now = deps.now();

  try {
    const row = await transact(deps.db, async (tx, uow) => {
      if (!membership) {
        // Posting in a public channel joins it (policy only allows this for PUBLIC).
        await tx.channelMember.createMany({
          data: [{ organizationId: ctx.orgId, channelId, userId: me }],
          skipDuplicates: true,
        });
        publishMembershipChange(deps, ctx, uow, channelId, [me], 'joined');
      }
      let parent: { id: string; authorId: string | null } | null = null;
      if (input.parentId) {
        const p = await tx.message.findFirst({
          where: { id: input.parentId, channelId, organizationId: ctx.orgId },
          select: { id: true, parentId: true, deletedAt: true, authorId: true },
        });
        if (!p)
          throw ValidationError.field(
            'parentId',
            'The message you are replying to does not exist in this channel',
          );
        if (p.parentId)
          throw ValidationError.field(
            'parentId',
            'Replies cannot be nested; reply to the thread instead',
          );
        if (p.deletedAt)
          throw ValidationError.field('parentId', 'The message you are replying to was deleted');
        parent = { id: p.id, authorId: p.authorId };
      }
      // Allocates the next seq; the row lock serializes concurrent senders.
      const [allocated] = await tx.$queryRaw<{ message_seq: number }[]>(Prisma.sql`
        UPDATE channels SET message_seq = message_seq + 1, last_message_at = ${now}, updated_at = ${now}
         WHERE id = ${channelId}::uuid AND organization_id = ${ctx.orgId}::uuid AND archived_at IS NULL
        RETURNING message_seq`);
      if (!allocated) throw new ConflictError('This channel is archived');
      const seq = allocated.message_seq;
      const created = await tx.message.create({
        data: {
          organizationId: ctx.orgId,
          channelId,
          seq,
          authorId: me,
          body: input.body,
          mentions,
          parentId: parent?.id ?? null,
          clientMessageId: input.clientMessageId,
          createdAt: now,
        },
        select: { id: true },
      });
      if (parent) {
        await tx.message.update({
          where: { id: parent.id },
          data: { replyCount: { increment: 1 }, lastReplyAt: now },
        });
        // The root's author and every replier follow the thread (if still org members).
        await tx.$executeRaw(Prisma.sql`
          INSERT INTO thread_subscriptions (organization_id, message_id, user_id, created_at)
          SELECT ${ctx.orgId}::uuid, ${parent.id}::uuid, m.user_id, ${now}
            FROM memberships m
           WHERE m.organization_id = ${ctx.orgId}::uuid AND m.user_id = ANY (${[me, parent.authorId].filter((v): v is string => v !== null)}::uuid[])
          ON CONFLICT DO NOTHING`);
      }
      if (input.attachmentIds && input.attachmentIds.length > 0) {
        await claimAttachments(tx, ctx, input.attachmentIds, { type: 'MESSAGE', id: created.id });
      }
      // Your own message is read by definition.
      await tx.$executeRaw(Prisma.sql`
        UPDATE channel_members SET last_read_seq = GREATEST(last_read_seq, ${seq}), last_read_at = ${now}
         WHERE channel_id = ${channelId}::uuid AND user_id = ${me}::uuid`);
      await recordEvent(tx, ctx.orgId, ctx.actor, {
        type: 'message.created',
        entityType: 'message',
        entityId: created.id,
        payload: {
          messageId: created.id,
          channelId,
          channelType: channel.type,
          channelName: channel.name,
          seq,
          parentId: parent?.id ?? null,
          mentions,
          excerpt: input.body.slice(0, 280),
        },
      });
      const full = await tx.message.findUniqueOrThrow({
        where: { id: created.id },
        select: MESSAGE_SELECT,
      });
      const dto = messageDto(full);
      uow.afterCommit(async () => {
        await deps.realtime.publish(
          `channel:${channelId}`,
          realtimeEvent('message.created', ctx.orgId, me, { message: dto }, now),
        );
        if (parent) {
          const updatedParent = await deps.db.message.findUnique({
            where: { id: parent.id },
            select: { replyCount: true, lastReplyAt: true },
          });
          if (updatedParent) {
            await deps.realtime.publish(
              `channel:${channelId}`,
              realtimeEvent(
                'message.thread_updated',
                ctx.orgId,
                me,
                {
                  messageId: parent.id,
                  replyCount: updatedParent.replyCount,
                  lastReplyAt: isoOrNull(updatedParent.lastReplyAt),
                },
                now,
              ),
            );
          }
        }
      });
      return full;
    });
    return messageDto(row);
  } catch (err) {
    // A concurrent retry of the same send won the race: return its message.
    if (isUniqueViolation(err)) {
      const winner = await findByClientId(deps.db, channelId, me, input.clientMessageId);
      if (winner) return messageDto(winner);
    }
    throw err;
  }
}

export async function editMessage(
  deps: CoreDeps,
  ctx: OrgContext,
  messageId: string,
  input: { body: string },
): Promise<MessageDto> {
  const { message, channel, attrs } = await loadMessage(deps, ctx, messageId);
  if (message.deletedAt) throw new NotFoundError('Message');
  assertCan(
    ctx.principal,
    'update',
    { kind: 'message', channel: attrs, message: { authorId: message.authorId } },
    'Message',
  );
  const mentions = await resolveMentions(deps.db, ctx, channel, extractMessageMentions(input.body));
  const previous = new Set(message.mentions);
  const row = await transact(deps.db, async (tx, uow) => {
    const updated = await tx.message.update({
      where: { id: messageId },
      data: { body: input.body, mentions, editedAt: deps.now() },
      select: MESSAGE_SELECT,
    });
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: 'message.updated',
      entityType: 'message',
      entityId: messageId,
      payload: {
        messageId,
        channelId: channel.id,
        channelType: channel.type,
        channelName: channel.name,
        parentId: message.parentId,
        mentions: mentions.filter((m) => !previous.has(m)),
        excerpt: input.body.slice(0, 280),
      },
    });
    const event = realtimeEvent(
      'message.updated',
      ctx.orgId,
      ctx.actor.userId,
      { message: messageDto(updated) },
      deps.now(),
    );
    uow.afterCommit(() => deps.realtime.publish(`channel:${channel.id}`, event));
    return updated;
  });
  return messageDto(row);
}

export async function deleteMessage(
  deps: CoreDeps,
  ctx: OrgContext,
  messageId: string,
): Promise<void> {
  const { message, channel, attrs } = await loadMessage(deps, ctx, messageId);
  if (message.deletedAt) return;
  assertCan(
    ctx.principal,
    'delete',
    { kind: 'message', channel: attrs, message: { authorId: message.authorId } },
    'Message',
  );
  const now = deps.now();
  await transact(deps.db, async (tx, uow) => {
    // Tombstone: content is erased, the row keeps the seq and any thread anchored on it.
    await tx.message.update({
      where: { id: messageId },
      data: { deletedAt: now, body: '', mentions: [], pinnedAt: null, pinnedById: null },
    });
    await tx.messageReaction.deleteMany({ where: { messageId } });
    await tx.attachment.updateMany({
      where: { messageId, deletedAt: null },
      data: { deletedAt: now },
    });
    if (message.parentId) {
      await tx.$executeRaw(
        Prisma.sql`UPDATE messages SET reply_count = GREATEST(reply_count - 1, 0) WHERE id = ${message.parentId}::uuid`,
      );
    }
    await tx.searchDocument.deleteMany({ where: { entityType: 'MESSAGE', entityId: messageId } });
    if (message.authorId !== ctx.principal.userId) {
      await audit(tx, {
        orgId: ctx.orgId,
        actor: ctx.actor,
        action: 'message.moderated',
        targetType: 'message',
        targetId: messageId,
        metadata: { channelId: channel.id, authorId: message.authorId },
      });
    }
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: 'message.deleted',
      entityType: 'message',
      entityId: messageId,
      payload: { messageId, channelId: channel.id, parentId: message.parentId },
    });
    const event = realtimeEvent(
      'message.deleted',
      ctx.orgId,
      ctx.actor.userId,
      { messageId, channelId: channel.id, parentId: message.parentId },
      now,
    );
    uow.afterCommit(() => deps.realtime.publish(`channel:${channel.id}`, event));
  });
}

const EMOJI_RE = /^[^\s\p{Cc}\p{Cf}<>]{1,32}$/u;
const MAX_DISTINCT_REACTIONS = 50;

export async function setMessageReaction(
  deps: CoreDeps,
  ctx: OrgContext,
  messageId: string,
  emoji: string,
  on: boolean,
): Promise<MessageDto> {
  const { message, channel, attrs } = await loadMessage(deps, ctx, messageId);
  if (message.deletedAt) throw new NotFoundError('Message');
  // Reacting is lightweight participation: same permission as posting.
  assertCan(ctx.principal, 'create', { kind: 'message', channel: attrs }, 'Message');
  if (!EMOJI_RE.test(emoji)) throw ValidationError.field('emoji', 'Invalid emoji');
  if (on) {
    const distinct = new Set(message.reactions.map((r) => r.emoji));
    if (!distinct.has(emoji) && distinct.size >= MAX_DISTINCT_REACTIONS)
      throw new ConflictError('This message has too many different reactions');
    await deps.db.messageReaction.createMany({
      data: [{ organizationId: ctx.orgId, messageId, userId: ctx.principal.userId, emoji }],
      skipDuplicates: true,
    });
  } else {
    await deps.db.messageReaction.deleteMany({
      where: { messageId, userId: ctx.principal.userId, emoji },
    });
  }
  const row = await deps.db.message.findUniqueOrThrow({
    where: { id: messageId },
    select: MESSAGE_SELECT,
  });
  const dto = messageDto(row);
  await deps.realtime.publish(
    `channel:${channel.id}`,
    realtimeEvent(
      'message.reactions_changed',
      ctx.orgId,
      ctx.actor.userId,
      { messageId, reactions: dto.reactions },
      deps.now(),
    ),
  );
  return dto;
}

export async function setMessagePinned(
  deps: CoreDeps,
  ctx: OrgContext,
  messageId: string,
  pinned: boolean,
): Promise<MessageDto> {
  const { message, channel, attrs } = await loadMessage(deps, ctx, messageId);
  if (message.deletedAt) throw new NotFoundError('Message');
  if (message.parentId) throw new ConflictError('Thread replies cannot be pinned');
  // Anyone who can post may pin (as in most chat tools).
  assertCan(ctx.principal, 'create', { kind: 'message', channel: attrs }, 'Message');
  const row = await deps.db.message.update({
    where: { id: messageId },
    data: pinned
      ? { pinnedAt: message.pinnedAt ?? deps.now(), pinnedById: ctx.principal.userId }
      : { pinnedAt: null, pinnedById: null },
    select: MESSAGE_SELECT,
  });
  const dto = messageDto(row);
  await deps.realtime.publish(
    `channel:${channel.id}`,
    realtimeEvent('message.updated', ctx.orgId, ctx.actor.userId, { message: dto }, deps.now()),
  );
  return dto;
}

export async function listPinnedMessages(
  deps: CoreDeps,
  ctx: OrgContext,
  channelId: string,
): Promise<MessageDto[]> {
  await loadChannel(deps.db, ctx, channelId);
  const rows = await deps.db.message.findMany({
    where: { channelId, organizationId: ctx.orgId, pinnedAt: { not: null }, deletedAt: null },
    orderBy: { pinnedAt: 'desc' },
    take: 100,
    select: MESSAGE_SELECT,
  });
  return rows.map(messageDto);
}

/**
 * Advances the caller's read marker. Monotonic (GREATEST) and clamped to the channel's
 * latest seq, so stale or forged values can neither rewind nor overshoot it.
 */
export async function markChannelRead(
  deps: CoreDeps,
  ctx: OrgContext,
  channelId: string,
  seq: number,
): Promise<{ lastReadSeq: number }> {
  const { membership } = await loadChannel(deps.db, ctx, channelId);
  if (!membership) return { lastReadSeq: 0 };
  const now = deps.now();
  const rows = await deps.db.$queryRaw<{ last_read_seq: number }[]>(Prisma.sql`
    UPDATE channel_members m
       SET last_read_seq = GREATEST(m.last_read_seq, LEAST(${seq}, c.message_seq)), last_read_at = ${now}
      FROM channels c
     WHERE c.id = m.channel_id AND m.channel_id = ${channelId}::uuid AND m.user_id = ${ctx.principal.userId}::uuid
    RETURNING m.last_read_seq`);
  const lastReadSeq = rows[0]?.last_read_seq ?? membership.lastReadSeq;
  if (lastReadSeq !== membership.lastReadSeq) {
    // Other tabs and devices of the same user update their unread badges.
    await deps.realtime.publish(
      `user:${ctx.principal.userId}`,
      realtimeEvent(
        'channel.read',
        ctx.orgId,
        ctx.principal.userId,
        { channelId, lastReadSeq },
        now,
      ),
    );
  }
  return { lastReadSeq };
}

/** Totals for the sidebar badge, computed with the same capped counts as channel DTOs. */
export async function chatUnreadSummary(
  deps: CoreDeps,
  ctx: OrgContext,
): Promise<{ unreadChannels: number; mentions: number }> {
  const channels = await listChannels(deps, ctx, { browse: false, includeArchived: false });
  return {
    unreadChannels: channels.filter((c) => c.unreadCount > 0).length,
    mentions: channels.reduce((sum, c) => sum + c.mentionCount, 0),
  };
}
