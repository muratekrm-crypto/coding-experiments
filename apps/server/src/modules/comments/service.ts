import { isDeepStrictEqual } from 'node:util';
import { and, asc, count, eq, inArray, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import { extractMentionedUserIds, extractPlainText, isUuid, type RichTextDoc } from '@nexus/shared';
import { commentsContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AfterCommit, type AppContext } from '../../context';
import { recordActivity } from '../../events/activity';
import { recordAudit, type RequestMeta } from '../../events/audit';
import { emit } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import { authorize } from '../../authz/resources';
import type { OrgContext } from '../../http/route';
import { AppError, NotFoundError, ValidationError } from '../../lib/errors';
import { linkAttachments } from '../attachments/link';
import { listCommentAttachments, softDeleteCommentAttachments } from '../attachments/queries';
import {
  afterTimeCursor,
  cursorKeyOf,
  decodeTimeCursor,
  encodeTimeCursor,
  timePage,
} from '../activity/keyset';
import {
  authorizeTargetComment,
  authorizeTargetRead,
  loadComment,
  targetColumnValues,
  targetOfRow,
  type CommentRow,
  type TargetAccess,
} from './access';

type Comment = commentsContract.Comment;
type CommentAttachment = commentsContract.CommentAttachment;
type CommentReactions = commentsContract.CommentReactions;
type CommentRealtimeEvents = commentsContract.CommentRealtimeEvents;
type CommentTarget = commentsContract.CommentTarget;
type CommentTargetType = commentsContract.CommentTargetType;
type CommentThread = commentsContract.CommentThread;
type CreateCommentBody = commentsContract.CreateCommentBody;
type ListCommentsQuery = commentsContract.ListCommentsQuery;
type ReactionSummary = commentsContract.ReactionSummary;
type UpdateCommentBody = commentsContract.UpdateCommentBody;

const EXCERPT_MAX = 280;
const TOMBSTONE_BODY: RichTextDoc = { type: 'doc', content: [] };

type CommentWithAuthor = CommentRow & {
  authorName: string | null;
  authorAvatarUrl: string | null;
};

// ------------------------------------------------------------------------------- read model

const commentColumns = {
  comment: schema.comments,
  authorName: schema.users.name,
  authorAvatarUrl: schema.users.avatarUrl,
};

function flattenAuthor(row: {
  comment: CommentRow;
  authorName: string | null;
  authorAvatarUrl: string | null;
}): CommentWithAuthor {
  return { ...row.comment, authorName: row.authorName, authorAvatarUrl: row.authorAvatarUrl };
}

async function reactionSummaries(
  db: Executor,
  orgId: string,
  commentIds: readonly string[],
  viewerId: string,
): Promise<Map<string, ReactionSummary[]>> {
  const out = new Map<string, ReactionSummary[]>();
  if (commentIds.length === 0) return out;
  const r = schema.commentReactions;
  const rows = await db
    .select({
      commentId: r.commentId,
      emoji: r.emoji,
      count: count(),
      reactedByMe: sql<boolean>`bool_or(${r.userId} = ${viewerId}::uuid)`,
      firstAt: sql<Date>`min(${r.createdAt})`,
    })
    .from(r)
    .where(and(eq(r.organizationId, orgId), inArray(r.commentId, [...commentIds])))
    .groupBy(r.commentId, r.emoji)
    .orderBy(sql`min(${r.createdAt})`, asc(r.emoji));
  for (const row of rows) {
    const list = out.get(row.commentId) ?? [];
    list.push({
      emoji: row.emoji,
      count: Number(row.count),
      reactedByMe: row.reactedByMe === true,
    });
    out.set(row.commentId, list);
  }
  return out;
}

function toCommentDto(
  row: CommentWithAuthor,
  target: CommentTarget,
  reactions: ReactionSummary[],
  attachments: CommentAttachment[],
  clientId?: string,
): Comment {
  const deleted = row.deletedAt !== null;
  return {
    id: row.id,
    target,
    parentId: row.parentId,
    author:
      !deleted && row.authorId && row.authorName !== null
        ? { id: row.authorId, name: row.authorName, avatarUrl: row.authorAvatarUrl }
        : null,
    body: deleted ? null : row.body,
    bodyText: deleted ? '' : row.bodyText,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    editedAt: row.editedAt?.toISOString() ?? null,
    deletedAt: row.deletedAt?.toISOString() ?? null,
    reactions: deleted ? [] : reactions,
    attachments: deleted ? [] : attachments,
    ...(clientId !== undefined ? { clientId } : {}),
  };
}

/** Assemble DTOs for a set of comment rows (reactions + attachments fetched in bulk). */
async function hydrate(
  db: Executor,
  org: OrgContext,
  target: CommentTarget | ((row: CommentWithAuthor) => CommentTarget),
  rows: CommentWithAuthor[],
): Promise<Map<string, Comment>> {
  const ids = rows.map((r) => r.id);
  const [reactions, attachments] = await Promise.all([
    reactionSummaries(db, org.id, ids, org.subject.userId),
    listCommentAttachments(db, org.id, ids),
  ]);
  const targetOf = typeof target === 'function' ? target : () => target;
  return new Map(
    rows.map((r) => [
      r.id,
      toCommentDto(r, targetOf(r), reactions.get(r.id) ?? [], attachments.get(r.id) ?? []),
    ]),
  );
}

async function selectComment(db: Executor, orgId: string, id: string): Promise<CommentWithAuthor> {
  const [row] = await db
    .select(commentColumns)
    .from(schema.comments)
    .leftJoin(schema.users, eq(schema.users.id, schema.comments.authorId))
    .where(and(eq(schema.comments.id, id), eq(schema.comments.organizationId, orgId)))
    .limit(1);
  if (!row) throw new NotFoundError('Comment');
  return flattenAuthor(row);
}

async function liveReplies(
  db: Executor,
  orgId: string,
  rootIds: readonly string[],
): Promise<CommentWithAuthor[]> {
  if (rootIds.length === 0) return [];
  const c = schema.comments;
  const rows = await db
    .select(commentColumns)
    .from(c)
    .leftJoin(schema.users, eq(schema.users.id, c.authorId))
    .where(and(eq(c.organizationId, orgId), inArray(c.parentId, [...rootIds]), isNull(c.deletedAt)))
    .orderBy(asc(c.createdAt), asc(c.id));
  return rows.map(flattenAuthor);
}

function threadsOf(
  roots: CommentWithAuthor[],
  replies: CommentWithAuthor[],
  dtos: Map<string, Comment>,
): CommentThread[] {
  const byRoot = new Map<string, Comment[]>();
  for (const reply of replies) {
    const list = byRoot.get(reply.parentId!) ?? [];
    list.push(dtos.get(reply.id)!);
    byRoot.set(reply.parentId!, list);
  }
  return roots.map((root) => {
    const list = byRoot.get(root.id) ?? [];
    return { ...dtos.get(root.id)!, replies: list, replyCount: list.length };
  });
}

/** Thread roots shown in listings: live ones, and deleted ones that still have live replies. */
function listedThreadRoot(): SQL {
  const c = schema.comments;
  return and(
    isNull(c.parentId),
    or(
      isNull(c.deletedAt),
      sql`EXISTS (SELECT 1 FROM ${c} r WHERE r.parent_id = ${c.id} AND r.deleted_at IS NULL)`,
    ),
  )!;
}

/**
 * Thread roots of a target, oldest first (keyset on created_at, id), each with its live
 * replies grouped. Deleted roots stay as tombstones while they still have live replies.
 */
export async function listComments(
  ctx: AppContext,
  org: OrgContext,
  target: TargetAccess,
  query: ListCommentsQuery,
): Promise<{ data: CommentThread[]; pageInfo: { nextCursor: string | null; hasMore: boolean } }> {
  authorizeTargetRead(org, target);
  const c = schema.comments;
  const cursor = decodeTimeCursor(query.cursor);
  const rows = await ctx.db
    .select({ ...commentColumns, cursorAt: cursorKeyOf(c.createdAt) })
    .from(c)
    .leftJoin(schema.users, eq(schema.users.id, c.authorId))
    .where(
      and(
        eq(c.organizationId, org.id),
        eq(c[target.column], target.id),
        listedThreadRoot(),
        afterTimeCursor(c.createdAt, c.id, cursor, 'asc'),
      ),
    )
    .orderBy(asc(c.createdAt), asc(c.id))
    .limit(query.limit + 1);
  const roots = rows.slice(0, query.limit).map(flattenAuthor);
  const replies = await liveReplies(
    ctx.db,
    org.id,
    roots.map((r) => r.id),
  );
  const ref = { type: target.type, id: target.id };
  const dtos = await hydrate(ctx.db, org, ref, [...roots, ...replies]);
  const threads = new Map(threadsOf(roots, replies, dtos).map((t) => [t.id, t]));
  const page = timePage(
    rows.map((r) => ({ id: r.comment.id, cursorAt: r.cursorAt })),
    query.limit,
    (r) => threads.get(r.id)!,
  );
  return page;
}

const TARGET_COLUMN = {
  issue: 'issueId',
  document: 'documentId',
  project_update: 'projectUpdateId',
} as const satisfies Record<CommentTargetType, TargetAccess['column']>;

/** A page of threads with the cursor that resumes the list after each thread. */
export interface ThreadPage {
  data: CommentThread[];
  cursors: string[];
  pageInfo: { nextCursor: string | null; hasMore: boolean };
}

/**
 * `listComments` for several targets of one type in a single round trip (GraphQL nested
 * connections: the first comments of every issue in a list). Same visibility, ordering and
 * cursor rules, with row_number() per target. Precondition: the caller has already authorized
 * read access to every target (GraphQL only resolves this below issues it returned).
 */
export async function listThreadsForTargets(
  ctx: Pick<AppContext, 'db'>,
  org: OrgContext,
  type: CommentTargetType,
  targetIds: readonly string[],
  query: ListCommentsQuery,
): Promise<Map<string, ThreadPage>> {
  const empty: ThreadPage = {
    data: [],
    cursors: [],
    pageInfo: { nextCursor: null, hasMore: false },
  };
  const out = new Map<string, ThreadPage>(targetIds.map((id) => [id, empty]));
  const ids = [...new Set(targetIds)].filter(isUuid);
  if (ids.length === 0) return out;
  const c = schema.comments;
  const column = c[TARGET_COLUMN[type]];
  const cursor = decodeTimeCursor(query.cursor);
  const ranked = ctx.db
    .select({
      id: c.id,
      rn: sql<number>`row_number() OVER (PARTITION BY ${column} ORDER BY ${c.createdAt}, ${c.id})`.as(
        'rn',
      ),
    })
    .from(c)
    .where(
      and(
        eq(c.organizationId, org.id),
        inArray(column, ids),
        listedThreadRoot(),
        afterTimeCursor(c.createdAt, c.id, cursor, 'asc'),
      ),
    )
    .as('ranked');
  const rows = await ctx.db
    .select({ ...commentColumns, cursorAt: cursorKeyOf(c.createdAt) })
    .from(ranked)
    .innerJoin(c, eq(c.id, ranked.id))
    .leftJoin(schema.users, eq(schema.users.id, c.authorId))
    .where(lte(ranked.rn, query.limit + 1))
    .orderBy(asc(c.createdAt), asc(c.id));

  const byTarget = new Map<string, typeof rows>();
  for (const row of rows) {
    const id = targetOfRow(row.comment).id;
    const list = byTarget.get(id) ?? [];
    list.push(row);
    byTarget.set(id, list);
  }
  const roots = [...byTarget.values()].flatMap((list) =>
    list.slice(0, query.limit).map(flattenAuthor),
  );
  const replies = await liveReplies(
    ctx.db,
    org.id,
    roots.map((r) => r.id),
  );
  const dtos = await hydrate(ctx.db, org, (r) => targetOfRow(r), [...roots, ...replies]);
  const threads = new Map(threadsOf(roots, replies, dtos).map((t) => [t.id, t]));
  for (const [id, list] of byTarget) {
    const page = timePage(
      list.map((r) => ({ id: r.comment.id, cursorAt: r.cursorAt })),
      query.limit,
      (r) => ({
        thread: threads.get(r.id)!,
        cursor: encodeTimeCursor({ at: r.cursorAt, id: r.id }),
      }),
    );
    out.set(id, {
      data: page.data.map((p) => p.thread),
      cursors: page.data.map((p) => p.cursor),
      pageInfo: page.pageInfo,
    });
  }
  return out;
}

/** One comment; a thread root comes with its live replies. */
export async function getComment(
  ctx: AppContext,
  org: OrgContext,
  commentId: string,
): Promise<CommentThread> {
  const { comment, target } = await loadComment(ctx.db, org, commentId);
  // Deleted replies are gone for readers; deleted roots remain visible as thread tombstones.
  if (comment.deletedAt && comment.parentId) throw new NotFoundError('Comment');
  const row = await selectComment(ctx.db, org.id, comment.id);
  const replies = comment.parentId ? [] : await liveReplies(ctx.db, org.id, [comment.id]);
  if (comment.deletedAt && replies.length === 0) throw new NotFoundError('Comment');
  const dtos = await hydrate(ctx.db, org, { type: target.type, id: target.id }, [row, ...replies]);
  return threadsOf([row], replies, dtos)[0]!;
}

// ----------------------------------------------------------------------------------- writes

/** Mentioned org members (excluding the author) who can read the target. */
async function resolveMentions(
  db: Executor,
  target: TargetAccess,
  body: RichTextDoc,
  authorId: string | null,
): Promise<string[]> {
  const candidates = extractMentionedUserIds(body).filter((id) => id !== authorId);
  if (candidates.length === 0) return [];
  const readers = new Set(await target.filterReaders(db, candidates));
  return candidates.filter((id) => readers.has(id));
}

function publish<T extends keyof CommentRealtimeEvents>(
  ctx: AppContext,
  hooks: AfterCommit,
  org: OrgContext,
  room: string,
  type: T,
  data: CommentRealtimeEvents[T],
  actorId: string | null = org.subject.userId,
): void {
  hooks.afterCommit(() => ctx.realtime.publish([room], { type, orgId: org.id, actorId, data }));
}

export async function createComment(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  loadTarget: (db: Executor) => Promise<TargetAccess>,
  input: CreateCommentBody,
): Promise<Comment> {
  return inTransaction(ctx, (tx, hooks) =>
    insertComment(tx, hooks, ctx, org, actor, loadTarget, input, org.subject.userId),
  );
}

/**
 * Create a comment inside the caller's transaction. `authorId` null posts a comment without a
 * human author (automation `add_comment` actions; the actor records who acted); such comments
 * cannot carry attachments and do not subscribe anyone to the issue.
 */
export async function insertComment(
  tx: Executor,
  hooks: AfterCommit,
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  loadTarget: (db: Executor) => Promise<TargetAccess>,
  input: CreateCommentBody,
  authorId: string | null,
): Promise<Comment> {
  const target = await loadTarget(tx);
  authorizeTargetComment(org, target);
  if (input.attachmentIds?.length && !authorId)
    throw new ValidationError('Comments without an author cannot have attachments', [
      { path: 'body.attachmentIds', message: 'Not allowed' },
    ]);

  let parentId: string | null = null;
  if (input.parentId) {
    // FOR SHARE: a concurrent delete of the root waits for this reply (and vice versa).
    const [parent] = await tx
      .select({
        id: schema.comments.id,
        parentId: schema.comments.parentId,
        targetId: schema.comments[target.column],
        deletedAt: schema.comments.deletedAt,
      })
      .from(schema.comments)
      .where(
        and(eq(schema.comments.id, input.parentId), eq(schema.comments.organizationId, org.id)),
      )
      .limit(1)
      .for('share');
    if (!parent || parent.targetId !== target.id || parent.deletedAt)
      throw new NotFoundError('Parent comment');
    if (parent.parentId !== null)
      throw new ValidationError('Replies can only be added to top-level comments', [
        { path: 'body.parentId', message: 'Must reference a top-level comment' },
      ]);
    parentId = parent.id;
  }

  const bodyText = extractPlainText(input.body);
  const mentionedUserIds = await resolveMentions(tx, target, input.body, authorId);
  const [inserted] = await tx
    .insert(schema.comments)
    .values({
      organizationId: org.id,
      ...targetColumnValues(target),
      parentId,
      authorId,
      body: input.body,
      bodyText,
    })
    .returning();
  const comment = inserted!;

  if (input.attachmentIds?.length && authorId) {
    await linkAttachments(tx, {
      organizationId: org.id,
      uploaderId: authorId,
      attachmentIds: input.attachmentIds,
      target: { type: 'comment', id: comment.id },
    });
  }
  if (target.type === 'issue' && authorId) {
    await tx
      .insert(schema.issueSubscribers)
      .values({ issueId: target.id, userId: authorId, organizationId: org.id })
      .onConflictDoNothing();
  }
  await recordActivity(tx, {
    organizationId: org.id,
    actor,
    ...target.activity,
    action: 'commented',
    changes: { comment: { from: null, to: comment.id } },
  });
  await emit(tx, 'comment.created', {
    organizationId: org.id,
    aggregateType: 'comment',
    aggregateId: comment.id,
    actor,
    payload: {
      comment: {
        id: comment.id,
        authorId,
        parentId,
        excerpt: bodyText.slice(0, EXCERPT_MAX),
        mentionedUserIds,
      },
      target: target.event,
    },
  });

  const ref = { type: target.type, id: target.id };
  const row = await selectComment(tx, org.id, comment.id);
  const dto = (await hydrate(tx, org, ref, [row])).get(comment.id)!;
  const result = input.clientId !== undefined ? { ...dto, clientId: input.clientId } : dto;
  publish(
    ctx,
    hooks,
    org,
    target.room,
    'comment.created',
    {
      target: ref,
      comment: { ...result, reactions: [] },
      ...(input.clientId !== undefined ? { clientId: input.clientId } : {}),
    },
    actor.id,
  );
  return result;
}

export async function updateComment(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  commentId: string,
  input: UpdateCommentBody,
): Promise<Comment> {
  return inTransaction(ctx, async (tx, hooks) => {
    const { comment, target, resource } = await loadComment(tx, org, commentId, {
      forUpdate: true,
    });
    if (comment.deletedAt) throw new NotFoundError('Comment');
    // Read access was checked by loadComment; an archived target is read-only for everyone.
    if (target.archived)
      throw new AppError('unprocessable', `${target.label} is archived`, { reason: 'archived' });
    authorize(org, 'update', resource, 'Comment');

    const ref = { type: target.type, id: target.id };
    // jsonb does not preserve key order, so compare structurally.
    const unchanged = isDeepStrictEqual(comment.body, input.body);
    if (!unchanged) {
      const authorId = comment.authorId ?? org.subject.userId;
      const bodyText = extractPlainText(input.body);
      const [mentioned, previous] = await Promise.all([
        resolveMentions(tx, target, input.body, authorId),
        resolveMentions(tx, target, comment.body, authorId),
      ]);
      const before = new Set(previous);
      await tx
        .update(schema.comments)
        .set({ body: input.body, bodyText, editedAt: ctx.clock.now() })
        .where(eq(schema.comments.id, comment.id));
      await emit(tx, 'comment.updated', {
        organizationId: org.id,
        aggregateType: 'comment',
        aggregateId: comment.id,
        actor,
        payload: {
          comment: {
            id: comment.id,
            authorId: comment.authorId,
            parentId: comment.parentId,
            excerpt: bodyText.slice(0, EXCERPT_MAX),
            mentionedUserIds: mentioned,
            newlyMentionedUserIds: mentioned.filter((id) => !before.has(id)),
          },
          target: target.event,
        },
      });
    }

    const row = await selectComment(tx, org.id, comment.id);
    const dto = (await hydrate(tx, org, ref, [row])).get(comment.id)!;
    const result = input.clientId !== undefined ? { ...dto, clientId: input.clientId } : dto;
    if (!unchanged) {
      publish(ctx, hooks, org, target.room, 'comment.updated', {
        target: ref,
        comment: {
          ...result,
          reactions: result.reactions.map((r) => ({ ...r, reactedByMe: false })),
        },
        ...(input.clientId !== undefined ? { clientId: input.clientId } : {}),
      });
    }
    return result;
  });
}

/**
 * Soft delete: the row stays (thread integrity) but loses its body, reactions and
 * attachments (files are purged by the cleanup job). Author or org admin/owner.
 */
export async function deleteComment(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  commentId: string,
  meta: RequestMeta,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    const { comment, target, resource } = await loadComment(tx, org, commentId, {
      forUpdate: true,
    });
    if (comment.deletedAt) throw new NotFoundError('Comment');
    authorize(org, 'delete', resource, 'Comment');

    await tx
      .update(schema.comments)
      .set({ deletedAt: ctx.clock.now(), body: TOMBSTONE_BODY, bodyText: '' })
      .where(eq(schema.comments.id, comment.id));
    await tx
      .delete(schema.commentReactions)
      .where(
        and(
          eq(schema.commentReactions.commentId, comment.id),
          eq(schema.commentReactions.organizationId, org.id),
        ),
      );
    await softDeleteCommentAttachments(tx, org.id, comment.id, ctx.clock.now());
    if (!resource.isAuthor) {
      // Moderation (an admin removing someone else's comment) is security-relevant.
      await recordAudit(tx, {
        organizationId: org.id,
        actor,
        action: 'comment.deleted',
        targetType: 'comment',
        targetId: comment.id,
        metadata: { authorId: comment.authorId, targetType: target.type, targetId: target.id },
        request: meta,
      });
    }
    await emit(tx, 'comment.deleted', {
      organizationId: org.id,
      aggregateType: 'comment',
      aggregateId: comment.id,
      actor,
      payload: { comment: { id: comment.id }, target: { type: target.type, id: target.id } },
    });
    publish(ctx, hooks, org, target.room, 'comment.deleted', {
      target: { type: target.type, id: target.id },
      commentId: comment.id,
      parentId: comment.parentId,
    });
  });
}

// -------------------------------------------------------------------------------- reactions

async function reactionsOf(
  db: Executor,
  org: OrgContext,
  commentId: string,
): Promise<CommentReactions> {
  const map = await reactionSummaries(db, org.id, [commentId], org.subject.userId);
  return { commentId, reactions: map.get(commentId) ?? [] };
}

/** Idempotent: adding an existing reaction is a no-op. */
export async function addReaction(
  ctx: AppContext,
  org: OrgContext,
  commentId: string,
  emoji: string,
): Promise<CommentReactions> {
  return inTransaction(ctx, async (tx, hooks) => {
    const { comment, target } = await loadComment(tx, org, commentId);
    if (comment.deletedAt) throw new NotFoundError('Comment');
    authorizeTargetComment(org, target);

    const r = schema.commentReactions;
    const distinct = await tx
      .selectDistinct({ emoji: r.emoji })
      .from(r)
      .where(and(eq(r.commentId, comment.id), eq(r.organizationId, org.id)))
      .limit(commentsContract.COMMENT_DISTINCT_REACTIONS_MAX + 1);
    if (
      distinct.length >= commentsContract.COMMENT_DISTINCT_REACTIONS_MAX &&
      !distinct.some((d) => d.emoji === emoji)
    ) {
      throw new AppError('unprocessable', 'This comment has too many different reactions');
    }
    const inserted = await tx
      .insert(r)
      .values({ commentId: comment.id, userId: org.subject.userId, organizationId: org.id, emoji })
      .onConflictDoNothing()
      .returning({ emoji: r.emoji });
    if (inserted.length > 0) {
      publish(ctx, hooks, org, target.room, 'comment.reaction_added', {
        target: { type: target.type, id: target.id },
        commentId: comment.id,
        emoji,
        userId: org.subject.userId,
      });
    }
    return reactionsOf(tx, org, comment.id);
  });
}

/** Idempotent: removing a reaction you do not have is a no-op. Needs only read access. */
export async function removeReaction(
  ctx: AppContext,
  org: OrgContext,
  commentId: string,
  emoji: string,
): Promise<CommentReactions> {
  return inTransaction(ctx, async (tx, hooks) => {
    const { comment, target } = await loadComment(tx, org, commentId);
    if (comment.deletedAt) throw new NotFoundError('Comment');
    const r = schema.commentReactions;
    const removed = await tx
      .delete(r)
      .where(
        and(
          eq(r.commentId, comment.id),
          eq(r.organizationId, org.id),
          eq(r.userId, org.subject.userId),
          eq(r.emoji, emoji),
        ),
      )
      .returning({ emoji: r.emoji });
    if (removed.length > 0) {
      publish(ctx, hooks, org, target.room, 'comment.reaction_removed', {
        target: { type: target.type, id: target.id },
        commentId: comment.id,
        emoji,
        userId: org.subject.userId,
      });
    }
    return reactionsOf(tx, org, comment.id);
  });
}
