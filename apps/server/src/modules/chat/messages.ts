import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  isNotNull,
  isNull,
  lt,
  lte,
  ne,
  sql,
  type SQL,
} from 'drizzle-orm';
import { decodeCursor, encodeCursor } from '@nexus/shared';
import { formatRoom } from '@nexus/shared/realtime';
import { chatContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { recordAudit, type RequestMeta } from '../../events/audit';
import { emit } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import { assertMembers, authorize } from '../../authz/resources';
import { NotFoundError, ValidationError } from '../../lib/errors';
import type { OrgContext } from '../../http/route';
import { linkAttachments } from '../attachments/link';
import {
  assertNotArchived,
  messageResource,
  readableChannel,
  readersAmong,
  unprocessable,
  type ChannelAccess,
} from './access';
import { excerptOf, historyWindow, newlyAdded, prefixTsQuery } from './logic';
import {
  findMessage,
  messageView,
  reactionsFor,
  selectMessages,
  toMessageDtos,
  type MessageRow,
} from './views';

type Message = chatContract.Message;
type MessagePage = chatContract.MessagePage;
type ReactionSummary = chatContract.ReactionSummary;
const { CHANNEL_PINS_MAX, MESSAGE_MENTIONS_MAX, MESSAGE_REACTION_EMOJIS_MAX, parseMentionTokens } =
  chatContract;

const c = schema.channels;
const cm = schema.channelMembers;
const m = schema.messages;
const r = schema.messageReactions;

type Page<T> = { data: T[]; pageInfo: { nextCursor: string | null; hasMore: boolean } };

function mentionsOf(body: string): string[] {
  const ids = parseMentionTokens(body);
  if (ids.length > MESSAGE_MENTIONS_MAX) {
    throw new ValidationError(`A message can mention at most ${MESSAGE_MENTIONS_MAX} people`, [
      { path: 'body.body', message: 'Too many mentions' },
    ]);
  }
  return ids;
}

/** Load a message of a readable channel (404 if absent or in another channel / org). */
async function requireMessage(
  db: Executor,
  org: OrgContext,
  channelId: string,
  messageId: string,
  options: { lock?: boolean } = {},
): Promise<MessageRow> {
  if (options.lock) {
    await db
      .select({ id: m.id })
      .from(m)
      .where(and(eq(m.id, messageId), eq(m.organizationId, org.id), eq(m.channelId, channelId)))
      .for('update');
  }
  const row = await findMessage(db, org.id, channelId, messageId);
  if (!row) throw new NotFoundError('Message');
  return row;
}

function assertLive(row: Pick<MessageRow, 'deletedAt'>): void {
  if (row.deletedAt !== null) throw unprocessable('This message was deleted', 'deleted');
}

// ------------------------------------------------------------------------------- reading

const rootsOf = (orgId: string, channelId: string): SQL =>
  and(eq(m.organizationId, orgId), eq(m.channelId, channelId), isNull(m.threadRootId))!;

async function anyRoot(db: Executor, base: SQL, cond: SQL): Promise<boolean> {
  const [row] = await db.select({ id: m.id }).from(m).where(and(base, cond)).limit(1);
  return row !== undefined;
}

/** Channel history (root messages, ascending seq) around a keyset window. */
export async function listMessages(
  ctx: AppContext,
  org: OrgContext,
  channelId: string,
  query: { before?: number; after?: number; around?: number; limit: number },
): Promise<MessagePage> {
  await readableChannel(ctx.db, org, channelId);
  const db = ctx.db;
  const base = rootsOf(org.id, channelId);
  const w = historyWindow(query);
  let page: MessageRow[];
  let hasOlder: boolean;
  let hasNewer: boolean;
  switch (w.mode) {
    case 'latest':
    case 'before': {
      const rows = await selectMessages(db)
        .where(and(base, w.mode === 'before' ? lt(m.seq, w.seq) : undefined))
        .orderBy(desc(m.seq))
        .limit(w.limit + 1);
      hasOlder = rows.length > w.limit;
      page = rows.slice(0, w.limit).reverse();
      hasNewer = w.mode === 'before' ? await anyRoot(db, base, gte(m.seq, w.seq)) : false;
      break;
    }
    case 'after': {
      const rows = await selectMessages(db)
        .where(and(base, gt(m.seq, w.seq)))
        .orderBy(asc(m.seq))
        .limit(w.limit + 1);
      hasNewer = rows.length > w.limit;
      page = rows.slice(0, w.limit);
      hasOlder = await anyRoot(db, base, lte(m.seq, w.seq));
      break;
    }
    case 'around': {
      const [older, newer] = await Promise.all([
        selectMessages(db)
          .where(and(base, lt(m.seq, w.seq)))
          .orderBy(desc(m.seq))
          .limit(w.olderLimit + 1),
        selectMessages(db)
          .where(and(base, gte(m.seq, w.seq)))
          .orderBy(asc(m.seq))
          .limit(w.newerLimit + 1),
      ]);
      hasOlder = older.length > w.olderLimit;
      hasNewer = newer.length > w.newerLimit;
      page = [...older.slice(0, w.olderLimit).reverse(), ...newer.slice(0, w.newerLimit)];
      break;
    }
  }
  const forward = w.mode === 'after';
  const hasMore = forward ? hasNewer : hasOlder;
  const edge = forward ? page.at(-1) : page[0];
  return {
    data: await toMessageDtos(db, org, page),
    pageInfo: {
      hasMore,
      nextCursor: hasMore && edge ? String(edge.seq) : null,
      hasOlder,
      hasNewer,
    },
  };
}

export async function getMessage(
  ctx: AppContext,
  org: OrgContext,
  channelId: string,
  messageId: string,
): Promise<Message> {
  await readableChannel(ctx.db, org, channelId);
  const row = await requireMessage(ctx.db, org, channelId, messageId);
  const [dto] = await toMessageDtos(ctx.db, org, [row]);
  return dto!;
}

/** Replies of a thread in ascending seq order (keyset `after`). */
export async function listReplies(
  ctx: AppContext,
  org: OrgContext,
  channelId: string,
  messageId: string,
  query: { after?: number; limit: number },
): Promise<Page<Message>> {
  await readableChannel(ctx.db, org, channelId);
  const root = await requireMessage(ctx.db, org, channelId, messageId);
  if (root.threadRootId !== null) throw new NotFoundError('Thread');
  const rows = await selectMessages(ctx.db)
    .where(
      and(
        eq(m.organizationId, org.id),
        eq(m.channelId, channelId),
        eq(m.threadRootId, root.id),
        query.after !== undefined ? gt(m.seq, query.after) : undefined,
      ),
    )
    .orderBy(asc(m.seq))
    .limit(query.limit + 1);
  const hasMore = rows.length > query.limit;
  const page = rows.slice(0, query.limit);
  const last = page.at(-1);
  return {
    data: await toMessageDtos(ctx.db, org, page),
    pageInfo: { hasMore, nextCursor: hasMore && last ? String(last.seq) : null },
  };
}

export async function listPins(
  ctx: AppContext,
  org: OrgContext,
  channelId: string,
): Promise<Message[]> {
  await readableChannel(ctx.db, org, channelId);
  const rows = await selectMessages(ctx.db)
    .where(
      and(
        eq(m.organizationId, org.id),
        eq(m.channelId, channelId),
        isNotNull(m.pinnedAt),
        isNull(m.deletedAt),
      ),
    )
    .orderBy(desc(m.pinnedAt), desc(m.id))
    .limit(CHANNEL_PINS_MAX);
  return toMessageDtos(ctx.db, org, rows);
}

/** Full-text search within one readable channel (newest first). */
export async function searchMessages(
  ctx: AppContext,
  org: OrgContext,
  channelId: string,
  query: { q: string; cursor?: string; limit: number },
): Promise<Page<Message>> {
  await readableChannel(ctx.db, org, channelId);
  const tsquery = prefixTsQuery(query.q);
  if (!tsquery) return { data: [], pageInfo: { hasMore: false, nextCursor: null } };
  const cursor = decodeCursor(query.cursor);
  const rows = await selectMessages(ctx.db)
    .where(
      and(
        eq(m.organizationId, org.id),
        eq(m.channelId, channelId),
        isNull(m.deletedAt),
        sql`${m.searchVector} @@ to_tsquery('simple', ${tsquery})`,
        cursor && typeof cursor.k === 'number' ? lt(m.seq, cursor.k) : undefined,
      ),
    )
    .orderBy(desc(m.seq))
    .limit(query.limit + 1);
  const hasMore = rows.length > query.limit;
  const page = rows.slice(0, query.limit);
  const last = page.at(-1);
  return {
    data: await toMessageDtos(ctx.db, org, page),
    pageInfo: {
      hasMore,
      nextCursor: hasMore && last ? encodeCursor({ k: last.seq, id: last.id }) : null,
    },
  };
}

// ------------------------------------------------------------------------------- writing

/** Load a channel for a write: readable (else 404), then archived (422) before role checks. */
async function writableChannel(
  db: Executor,
  org: OrgContext,
  channelId: string,
): Promise<ChannelAccess> {
  const access = await readableChannel(db, org, channelId);
  assertNotArchived(access.channel);
  return access;
}

export async function postMessage(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  channelId: string,
  input: { body: string; threadRootId?: string | null; attachmentIds: string[] },
): Promise<Message> {
  const authorId = org.subject.userId;
  const mentioned = mentionsOf(input.body);
  return inTransaction(ctx, async (tx, hooks) => {
    const access = await writableChannel(tx, org, channelId);
    let root: MessageRow | null = null;
    if (input.threadRootId) {
      root = await requireMessage(tx, org, channelId, input.threadRootId);
      if (root.threadRootId !== null)
        throw unprocessable('Replies can only be posted to a thread root message', 'not_a_root');
      assertLive(root);
      authorize(org, 'comment', messageResource(access, root.authorId, org), 'Message');
    } else {
      authorize(org, 'create', messageResource(access, authorId, org), 'Message');
    }
    await assertMembers(tx, org.id, mentioned);

    const now = ctx.clock.now();
    // Atomic, gapless per-channel sequence: the row lock serializes concurrent posters and a
    // rollback anywhere below also undoes the increment.
    const [alloc] = await tx
      .update(c)
      .set({
        lastMessageSeq: sql`${c.lastMessageSeq} + 1`,
        ...(root ? {} : { lastMessageAt: now }),
        updatedAt: sql`${c.updatedAt}`,
      })
      .where(and(eq(c.id, channelId), eq(c.organizationId, org.id), isNull(c.archivedAt)))
      .returning({ seq: c.lastMessageSeq });
    if (!alloc) throw unprocessable('Channel is archived', 'archived');

    const [row] = await tx
      .insert(m)
      .values({
        organizationId: org.id,
        channelId,
        seq: alloc.seq,
        authorId,
        body: input.body,
        mentionedUserIds: mentioned,
        threadRootId: root?.id ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: m.id });
    const messageId = row!.id;

    let threadParticipantIds: string[] | undefined;
    let threadRootAuthorId: string | null | undefined;
    if (root) {
      const bumped = await tx
        .update(m)
        .set({
          replyCount: sql`${m.replyCount} + 1`,
          lastReplyAt: now,
          updatedAt: sql`${m.updatedAt}`,
        })
        .where(and(eq(m.id, root.id), eq(m.organizationId, org.id), isNull(m.deletedAt)))
        .returning({ id: m.id });
      if (bumped.length === 0) throw unprocessable('This message was deleted', 'deleted');
      const prior = await tx
        .selectDistinct({ authorId: m.authorId })
        .from(m)
        .where(
          and(
            eq(m.organizationId, org.id),
            eq(m.threadRootId, root.id),
            isNull(m.deletedAt),
            isNotNull(m.authorId),
            ne(m.id, messageId),
          ),
        )
        .limit(200);
      const candidates = prior
        .map((p) => p.authorId!)
        .filter((id) => id !== authorId && id !== root!.authorId);
      threadParticipantIds = await readersAmong(tx, org.id, access.channel, candidates);
      threadRootAuthorId =
        root.authorId && (await readersAmong(tx, org.id, access.channel, [root.authorId])).length
          ? root.authorId
          : null;
    } else {
      // Posting at the bottom of a channel means you have seen it.
      await tx
        .update(cm)
        .set({
          lastReadSeq: sql`GREATEST(${cm.lastReadSeq}, ${alloc.seq}::bigint)`,
          lastReadAt: now,
        })
        .where(and(eq(cm.channelId, channelId), eq(cm.userId, authorId)));
    }

    await linkAttachments(tx, {
      organizationId: org.id,
      uploaderId: authorId,
      attachmentIds: input.attachmentIds,
      target: { type: 'message', id: messageId },
    });

    const notify = await readersAmong(
      tx,
      org.id,
      access.channel,
      mentioned.filter((id) => id !== authorId),
    );
    await emit(tx, 'message.created', {
      organizationId: org.id,
      aggregateType: 'message',
      aggregateId: messageId,
      actor,
      payload: {
        message: {
          id: messageId,
          channelId,
          authorId,
          threadRootId: root?.id ?? null,
          excerpt: excerptOf(input.body),
          mentionedUserIds: notify,
        },
        channel: { id: channelId, type: access.channel.type, name: access.channel.name },
        ...(root ? { threadRootAuthorId, threadParticipantIds } : {}),
      },
    });

    const dto = await messageView(tx, org, channelId, messageId);
    hooks.afterCommit(() =>
      ctx.realtime.publish([formatRoom('channel', channelId)], {
        type: 'message.created',
        orgId: org.id,
        actorId: authorId,
        data: dto,
      }),
    );
    return dto;
  });
}

export async function editMessage(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  channelId: string,
  messageId: string,
  body: string,
): Promise<Message> {
  const mentioned = mentionsOf(body);
  return inTransaction(ctx, async (tx, hooks) => {
    const access = await writableChannel(tx, org, channelId);
    const row = await requireMessage(tx, org, channelId, messageId, { lock: true });
    authorize(org, 'update', messageResource(access, row.authorId, org), 'Message');
    assertLive(row);
    if (row.body === body) return (await toMessageDtos(tx, org, [row]))[0]!;
    await assertMembers(tx, org.id, mentioned);
    const now = ctx.clock.now();
    await tx
      .update(m)
      .set({ body, mentionedUserIds: mentioned, editedAt: now })
      .where(and(eq(m.id, messageId), eq(m.organizationId, org.id)));
    const others = mentioned.filter((id) => id !== row.authorId);
    const notify = await readersAmong(tx, org.id, access.channel, others);
    const fresh = new Set(newlyAdded(row.mentionedUserIds, others));
    await emit(tx, 'message.updated', {
      organizationId: org.id,
      aggregateType: 'message',
      aggregateId: messageId,
      actor,
      payload: {
        message: {
          id: messageId,
          channelId,
          authorId: row.authorId,
          excerpt: excerptOf(body),
          mentionedUserIds: notify,
          newlyMentionedUserIds: notify.filter((id) => fresh.has(id)),
        },
      },
    });
    hooks.afterCommit(() =>
      ctx.realtime.publish([formatRoom('channel', channelId)], {
        type: 'message.updated',
        orgId: org.id,
        actorId: org.subject.userId,
        data: {
          id: messageId,
          channelId,
          threadRootId: row.threadRootId,
          body,
          mentionedUserIds: mentioned,
          editedAt: now.toISOString(),
        },
      }),
    );
    return messageView(tx, org, channelId, messageId);
  });
}

/** Tombstone a message: the row (and its thread) stays, the content goes. Idempotent. */
export async function deleteMessage(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  channelId: string,
  messageId: string,
  meta: RequestMeta,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    const access = await writableChannel(tx, org, channelId);
    const row = await requireMessage(tx, org, channelId, messageId, { lock: true });
    authorize(org, 'delete', messageResource(access, row.authorId, org), 'Message');
    if (row.deletedAt !== null) return;
    const now = ctx.clock.now();
    await tx
      .update(m)
      .set({
        deletedAt: now,
        body: '',
        mentionedUserIds: [],
        pinnedAt: null,
        pinnedById: null,
      })
      .where(and(eq(m.id, messageId), eq(m.organizationId, org.id)));
    await tx.delete(r).where(and(eq(r.messageId, messageId), eq(r.organizationId, org.id)));
    await tx
      .update(schema.attachments)
      .set({ deletedAt: now })
      .where(
        and(
          eq(schema.attachments.messageId, messageId),
          eq(schema.attachments.organizationId, org.id),
          isNull(schema.attachments.deletedAt),
        ),
      );
    if (row.threadRootId) {
      // reply_count counts live replies.
      await tx
        .update(m)
        .set({ replyCount: sql`GREATEST(${m.replyCount} - 1, 0)`, updatedAt: sql`${m.updatedAt}` })
        .where(and(eq(m.id, row.threadRootId), eq(m.organizationId, org.id)));
    }
    if (row.authorId !== org.subject.userId) {
      await recordAudit(tx, {
        organizationId: org.id,
        actor,
        action: 'message.moderated',
        targetType: 'message',
        targetId: messageId,
        metadata: { channelId, authorId: row.authorId },
        request: meta,
      });
    }
    await emit(tx, 'message.deleted', {
      organizationId: org.id,
      aggregateType: 'message',
      aggregateId: messageId,
      actor,
      payload: { message: { id: messageId, channelId } },
    });
    hooks.afterCommit(() =>
      ctx.realtime.publish([formatRoom('channel', channelId)], {
        type: 'message.deleted',
        orgId: org.id,
        actorId: org.subject.userId,
        data: { id: messageId, channelId, seq: row.seq, threadRootId: row.threadRootId },
      }),
    );
  });
}

// ----------------------------------------------------------------------- reactions & pins

async function reactionsOf(tx: Executor, org: OrgContext, messageId: string) {
  return (await reactionsFor(tx, org.id, org.subject.userId, [messageId])).get(messageId) ?? [];
}

export async function addReaction(
  ctx: AppContext,
  org: OrgContext,
  channelId: string,
  messageId: string,
  emoji: string,
): Promise<ReactionSummary[]> {
  const userId = org.subject.userId;
  return inTransaction(ctx, async (tx, hooks) => {
    const access = await writableChannel(tx, org, channelId);
    const row = await requireMessage(tx, org, channelId, messageId, { lock: true });
    authorize(org, 'comment', messageResource(access, row.authorId, org), 'Message');
    assertLive(row);
    const [distinct] = await tx
      .select({
        n: sql<number>`count(DISTINCT ${r.emoji})::int`,
        has: sql<boolean>`coalesce(bool_or(${r.emoji} = ${emoji}), false)`,
      })
      .from(r)
      .where(and(eq(r.messageId, messageId), eq(r.organizationId, org.id)));
    if (!distinct?.has && (distinct?.n ?? 0) >= MESSAGE_REACTION_EMOJIS_MAX)
      throw unprocessable('This message has too many different reactions', 'limit');
    const inserted = await tx
      .insert(r)
      .values({ messageId, userId, organizationId: org.id, emoji })
      .onConflictDoNothing()
      .returning({ emoji: r.emoji });
    if (inserted.length > 0) {
      hooks.afterCommit(() =>
        ctx.realtime.publish([formatRoom('channel', channelId)], {
          type: 'message.reaction_added',
          orgId: org.id,
          actorId: userId,
          data: { channelId, messageId, emoji, userId },
        }),
      );
    }
    return reactionsOf(tx, org, messageId);
  });
}

export async function removeReaction(
  ctx: AppContext,
  org: OrgContext,
  channelId: string,
  messageId: string,
  emoji: string,
): Promise<ReactionSummary[]> {
  const userId = org.subject.userId;
  return inTransaction(ctx, async (tx, hooks) => {
    const access = await writableChannel(tx, org, channelId);
    const row = await requireMessage(tx, org, channelId, messageId);
    authorize(org, 'comment', messageResource(access, row.authorId, org), 'Message');
    const removed = await tx
      .delete(r)
      .where(
        and(
          eq(r.messageId, messageId),
          eq(r.userId, userId),
          eq(r.emoji, emoji),
          eq(r.organizationId, org.id),
        ),
      )
      .returning({ emoji: r.emoji });
    if (removed.length > 0) {
      hooks.afterCommit(() =>
        ctx.realtime.publish([formatRoom('channel', channelId)], {
          type: 'message.reaction_removed',
          orgId: org.id,
          actorId: userId,
          data: { channelId, messageId, emoji, userId },
        }),
      );
    }
    return reactionsOf(tx, org, messageId);
  });
}

export async function setPinned(
  ctx: AppContext,
  org: OrgContext,
  channelId: string,
  messageId: string,
  pinned: boolean,
): Promise<Message> {
  const userId = org.subject.userId;
  return inTransaction(ctx, async (tx, hooks) => {
    const access = await writableChannel(tx, org, channelId);
    const row = await requireMessage(tx, org, channelId, messageId);
    authorize(org, 'administer', messageResource(access, row.authorId, org), 'Message');
    assertLive(row);
    if (pinned && row.pinnedAt === null) {
      // Serialize pinning per channel so the cap holds under concurrency.
      await tx.select({ id: c.id }).from(c).where(eq(c.id, channelId)).for('update');
      const [n] = await tx
        .select({ n: count() })
        .from(m)
        .where(and(eq(m.channelId, channelId), isNotNull(m.pinnedAt), isNull(m.deletedAt)));
      if (Number(n?.n ?? 0) >= CHANNEL_PINS_MAX)
        throw unprocessable(`A channel can have at most ${CHANNEL_PINS_MAX} pins`, 'limit');
    }
    const changed = await tx
      .update(m)
      .set(
        pinned
          ? { pinnedAt: ctx.clock.now(), pinnedById: userId, updatedAt: sql`${m.updatedAt}` }
          : { pinnedAt: null, pinnedById: null, updatedAt: sql`${m.updatedAt}` },
      )
      .where(
        and(
          eq(m.id, messageId),
          eq(m.organizationId, org.id),
          pinned ? isNull(m.pinnedAt) : isNotNull(m.pinnedAt),
        ),
      )
      .returning({ id: m.id });
    if (changed.length > 0) {
      hooks.afterCommit(() =>
        ctx.realtime.publish([formatRoom('channel', channelId)], {
          type: pinned ? 'message.pinned' : 'message.unpinned',
          orgId: org.id,
          actorId: userId,
          data: { channelId, messageId, pinnedById: pinned ? userId : null },
        }),
      );
    }
    return messageView(tx, org, channelId, messageId);
  });
}
