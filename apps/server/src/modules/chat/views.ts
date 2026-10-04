import { and, asc, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm';
import { chatContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import type { OrgContext } from '../../http/route';

/**
 * Read-model helpers: turn channel / message rows into API DTOs for a given viewer.
 * Every query here is tenant-scoped; callers authorize before calling.
 */

type Channel = chatContract.Channel;
type Message = chatContract.Message;
type ReactionSummary = chatContract.ReactionSummary;
const { UNREAD_COUNT_CAP } = chatContract;

const c = schema.channels;
const cm = schema.channelMembers;
const m = schema.messages;

/**
 * Unread counters only consider messages within this many seqs of the channel head when
 * looking for mentions (bounded scan; unread counting itself stops after UNREAD_COUNT_CAP rows).
 */
const MENTION_SCAN_WINDOW = 1000;

/**
 * Columns selected for a channel row plus the viewer's membership and counters. Requires
 * `channels` LEFT JOIN `channel_members` (viewer's row) in the FROM clause.
 */
export function channelSelection(viewerId: string) {
  return {
    channel: c,
    memberRole: cm.role,
    lastReadSeq: cm.lastReadSeq,
    lastReadAt: cm.lastReadAt,
    muted: cm.muted,
    joinedAt: cm.joinedAt,
    memberCount: sql<number>`(SELECT count(*)::int FROM ${cm} mc WHERE mc.channel_id = ${c.id})`,
    unreadCount: unreadCountSql(viewerId, false),
    mentionCount: unreadCountSql(viewerId, true),
  };
}

/** Viewer's membership row joined to channels. */
export function viewerMembershipJoin(viewerId: string): SQL {
  return and(eq(cm.channelId, c.id), eq(cm.userId, viewerId))!;
}

/**
 * Capped count of unread root messages by others after the viewer's read marker
 * (0 when the viewer is not a member). Uses the (channel_id, seq) unique index.
 */
function unreadCountSql(viewerId: string, mentionsOnly: boolean): SQL<number> {
  const lowerBound = mentionsOnly
    ? sql`GREATEST(${cm.lastReadSeq}, ${c.lastMessageSeq} - ${MENTION_SCAN_WINDOW})`
    : sql`${cm.lastReadSeq}`;
  const mentionFilter = mentionsOnly
    ? sql` AND ${viewerId}::uuid = ANY(um.mentioned_user_ids)`
    : sql``;
  return sql<number>`CASE WHEN ${cm.userId} IS NULL THEN 0 ELSE (
    SELECT count(*)::int FROM (
      SELECT 1 FROM ${m} um
      WHERE um.channel_id = ${c.id}
        AND um.seq > ${lowerBound}
        AND um.thread_root_id IS NULL
        AND um.deleted_at IS NULL
        AND um.author_id IS DISTINCT FROM ${viewerId}::uuid${mentionFilter}
      LIMIT ${UNREAD_COUNT_CAP}
    ) unread
  ) END`;
}

export type ChannelSelectionRow = {
  channel: typeof schema.channels.$inferSelect;
  memberRole: 'admin' | 'member' | null;
  lastReadSeq: number | null;
  lastReadAt: Date | null;
  muted: boolean | null;
  joinedAt: Date | null;
  memberCount: number;
  unreadCount: number;
  mentionCount: number;
};

/** Build DTOs for channel rows (loads DM participants in one batch). */
export async function toChannelDtos(
  db: Executor,
  orgId: string,
  rows: readonly ChannelSelectionRow[],
): Promise<Channel[]> {
  const directIds = rows
    .filter((r) => r.channel.type === 'dm' || r.channel.type === 'group_dm')
    .map((r) => r.channel.id);
  const participants = new Map<string, Channel['participants'] & object>();
  if (directIds.length > 0) {
    const prows = await db
      .select({
        channelId: cm.channelId,
        id: schema.users.id,
        name: schema.users.name,
        avatarUrl: schema.users.avatarUrl,
      })
      .from(cm)
      .innerJoin(schema.users, eq(schema.users.id, cm.userId))
      .where(and(eq(cm.organizationId, orgId), inArray(cm.channelId, directIds)))
      .orderBy(asc(cm.joinedAt), asc(cm.userId));
    for (const p of prows) {
      const list = participants.get(p.channelId) ?? [];
      list.push({ id: p.id, name: p.name, avatarUrl: p.avatarUrl });
      participants.set(p.channelId, list);
    }
  }
  return rows.map((r) => {
    const ch = r.channel;
    const isDirect = ch.type === 'dm' || ch.type === 'group_dm';
    return {
      id: ch.id,
      type: ch.type,
      name: ch.name,
      topic: ch.topic,
      description: ch.description,
      teamId: ch.teamId,
      createdById: ch.createdById,
      createdAt: ch.createdAt.toISOString(),
      updatedAt: ch.updatedAt.toISOString(),
      archivedAt: ch.archivedAt?.toISOString() ?? null,
      lastMessageSeq: ch.lastMessageSeq,
      lastMessageAt: ch.lastMessageAt?.toISOString() ?? null,
      memberCount: r.memberCount,
      participants: isDirect ? (participants.get(ch.id) ?? []) : null,
      membership:
        r.memberRole !== null && r.joinedAt !== null
          ? {
              role: r.memberRole,
              lastReadSeq: r.lastReadSeq ?? 0,
              lastReadAt: r.lastReadAt?.toISOString() ?? null,
              muted: r.muted ?? false,
              joinedAt: r.joinedAt.toISOString(),
            }
          : null,
      unreadCount: Math.min(r.unreadCount, UNREAD_COUNT_CAP),
      mentionCount: Math.min(r.mentionCount, UNREAD_COUNT_CAP),
    };
  });
}

/** One channel DTO for the viewer (the caller has already authorized read access). */
export async function channelView(
  db: Executor,
  org: OrgContext,
  channelId: string,
): Promise<Channel> {
  const rows = await db
    .select(channelSelection(org.subject.userId))
    .from(c)
    .leftJoin(cm, viewerMembershipJoin(org.subject.userId))
    .where(and(eq(c.id, channelId), eq(c.organizationId, org.id)))
    .limit(1);
  const [dto] = await toChannelDtos(db, org.id, rows);
  return dto!;
}

/** Viewer's read state for a channel (marker + capped counters). */
export async function readStateOf(
  db: Executor,
  org: OrgContext,
  channelId: string,
): Promise<{
  lastReadSeq: number;
  lastReadAt: Date | null;
  unreadCount: number;
  mentionCount: number;
}> {
  const sel = channelSelection(org.subject.userId);
  const [row] = await db
    .select({
      lastReadSeq: sel.lastReadSeq,
      lastReadAt: sel.lastReadAt,
      unreadCount: sel.unreadCount,
      mentionCount: sel.mentionCount,
    })
    .from(c)
    .leftJoin(cm, viewerMembershipJoin(org.subject.userId))
    .where(and(eq(c.id, channelId), eq(c.organizationId, org.id)))
    .limit(1);
  return {
    lastReadSeq: row?.lastReadSeq ?? 0,
    lastReadAt: row?.lastReadAt ?? null,
    unreadCount: Math.min(row?.unreadCount ?? 0, UNREAD_COUNT_CAP),
    mentionCount: Math.min(row?.mentionCount ?? 0, UNREAD_COUNT_CAP),
  };
}

// ------------------------------------------------------------------------------- messages

/** Message columns without the (large) generated search vector, plus author display data. */
export const messageColumns = {
  id: m.id,
  organizationId: m.organizationId,
  channelId: m.channelId,
  seq: m.seq,
  authorId: m.authorId,
  body: m.body,
  mentionedUserIds: m.mentionedUserIds,
  threadRootId: m.threadRootId,
  replyCount: m.replyCount,
  lastReplyAt: m.lastReplyAt,
  editedAt: m.editedAt,
  deletedAt: m.deletedAt,
  pinnedAt: m.pinnedAt,
  pinnedById: m.pinnedById,
  createdAt: m.createdAt,
  authorName: schema.users.name,
  authorAvatarUrl: schema.users.avatarUrl,
};

export type MessageRow = {
  id: string;
  organizationId: string;
  channelId: string;
  seq: number;
  authorId: string | null;
  body: string;
  mentionedUserIds: string[];
  threadRootId: string | null;
  replyCount: number;
  lastReplyAt: Date | null;
  editedAt: Date | null;
  deletedAt: Date | null;
  pinnedAt: Date | null;
  pinnedById: string | null;
  createdAt: Date;
  authorName: string | null;
  authorAvatarUrl: string | null;
};

/** `SELECT messageColumns FROM messages LEFT JOIN users (author)` — callers add WHERE/ORDER. */
export function selectMessages(db: Executor) {
  return db.select(messageColumns).from(m).leftJoin(schema.users, eq(schema.users.id, m.authorId));
}

const REACTION_USERS_MAX = 20;

export async function reactionsFor(
  db: Executor,
  orgId: string,
  viewerId: string,
  messageIds: readonly string[],
): Promise<Map<string, ReactionSummary[]>> {
  const out = new Map<string, ReactionSummary[]>();
  if (messageIds.length === 0) return out;
  const r = schema.messageReactions;
  const rows = await db
    .select({
      messageId: r.messageId,
      emoji: r.emoji,
      count: sql<number>`count(*)::int`,
      userIds: sql<
        string[]
      >`(array_agg(${r.userId} ORDER BY ${r.createdAt}, ${r.userId}))[1:${sql.raw(String(REACTION_USERS_MAX))}]`,
      reacted: sql<boolean>`bool_or(${r.userId} = ${viewerId}::uuid)`,
    })
    .from(r)
    .where(and(eq(r.organizationId, orgId), inArray(r.messageId, [...messageIds])))
    .groupBy(r.messageId, r.emoji)
    .orderBy(sql`min(${r.createdAt})`, r.emoji);
  for (const row of rows) {
    const list = out.get(row.messageId) ?? [];
    list.push({ emoji: row.emoji, count: row.count, userIds: row.userIds, reacted: row.reacted });
    out.set(row.messageId, list);
  }
  return out;
}

async function attachmentsFor(db: Executor, orgId: string, messageIds: readonly string[]) {
  const out = new Map<string, Message['attachments']>();
  if (messageIds.length === 0) return out;
  const a = schema.attachments;
  const rows = await db
    .select({
      id: a.id,
      messageId: a.messageId,
      filename: a.filename,
      contentType: a.contentType,
      sizeBytes: a.sizeBytes,
    })
    .from(a)
    .where(
      and(
        eq(a.organizationId, orgId),
        inArray(a.messageId, [...messageIds]),
        eq(a.status, 'linked'),
        isNull(a.deletedAt),
      ),
    )
    .orderBy(asc(a.createdAt), asc(a.id));
  for (const row of rows) {
    const list = out.get(row.messageId!) ?? [];
    list.push({
      id: row.id,
      filename: row.filename,
      contentType: row.contentType,
      sizeBytes: row.sizeBytes,
    });
    out.set(row.messageId!, list);
  }
  return out;
}

/** Build message DTOs (reactions + attachments batched). Tombstones lose body and extras. */
export async function toMessageDtos(
  db: Executor,
  org: OrgContext,
  rows: readonly MessageRow[],
): Promise<Message[]> {
  const live = rows.filter((r) => r.deletedAt === null).map((r) => r.id);
  const [reactions, attachments] = await Promise.all([
    reactionsFor(db, org.id, org.subject.userId, live),
    attachmentsFor(db, org.id, live),
  ]);
  return rows.map((r) => {
    const deleted = r.deletedAt !== null;
    return {
      id: r.id,
      channelId: r.channelId,
      seq: r.seq,
      authorId: r.authorId,
      author:
        r.authorId && r.authorName !== null
          ? { id: r.authorId, name: r.authorName, avatarUrl: r.authorAvatarUrl }
          : null,
      body: deleted ? null : r.body,
      mentionedUserIds: deleted ? [] : r.mentionedUserIds,
      threadRootId: r.threadRootId,
      replyCount: r.replyCount,
      lastReplyAt: r.lastReplyAt?.toISOString() ?? null,
      editedAt: r.editedAt?.toISOString() ?? null,
      deletedAt: r.deletedAt?.toISOString() ?? null,
      pinnedAt: deleted ? null : (r.pinnedAt?.toISOString() ?? null),
      pinnedById: deleted ? null : r.pinnedById,
      createdAt: r.createdAt.toISOString(),
      reactions: deleted ? [] : (reactions.get(r.id) ?? []),
      attachments: deleted ? [] : (attachments.get(r.id) ?? []),
    };
  });
}

/** Load one message of a channel (tenant- and channel-scoped); null when absent. */
export async function findMessage(
  db: Executor,
  orgId: string,
  channelId: string,
  messageId: string,
): Promise<MessageRow | null> {
  const [row] = await selectMessages(db)
    .where(and(eq(m.id, messageId), eq(m.organizationId, orgId), eq(m.channelId, channelId)))
    .limit(1);
  return row ?? null;
}

export async function messageView(
  db: Executor,
  org: OrgContext,
  channelId: string,
  messageId: string,
): Promise<Message> {
  const row = await findMessage(db, org.id, channelId, messageId);
  const [dto] = await toMessageDtos(db, org, row ? [row] : []);
  return dto!;
}
