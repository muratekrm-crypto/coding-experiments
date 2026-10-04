import { isUniqueViolation, Prisma } from '@nexus/db';
import {
  extractMentionedUserIds,
  richTextToPlainText,
  type RichTextDoc,
} from '@nexus/shared/rich-text';
import type { CommentParent } from '@nexus/shared/authz';
import type { CommentDto } from '@nexus/shared/schemas';
import { assertCan, PROJECT_ATTR_SELECT, projectAttrs, spaceAttrs, teamAttrs } from '../authz.js';
import type { OrgContext } from '../context.js';
import type { CoreDeps } from '../deps.js';
import { NotFoundError, ValidationError } from '../errors.js';
import { realtimeEvent, recordEvent, transact } from '../events.js';
import {
  asJson,
  iso,
  isoOrNull,
  summarizeReactions,
  userSummary,
  USER_SUMMARY_SELECT,
} from '../presenters.js';
import { recordActivity } from './activity.js';
import { identifierOf, resolveIssue } from './issues/common.js';

export type CommentTarget =
  { issueId: string } | { documentId: string } | { projectUpdateId: string };

interface ResolvedTarget {
  parent: CommentParent;
  where: { issueId: string } | { documentId: string } | { projectUpdateId: string };
  entityType: 'issue' | 'document' | 'projectUpdate';
  entityId: string;
  topic: string;
  label: string;
  creatorId: string | null;
}

/** Resolves the commented-on resource and enforces read access to it. */
async function resolveTarget(
  deps: CoreDeps,
  ctx: OrgContext,
  target: CommentTarget,
): Promise<ResolvedTarget> {
  if ('issueId' in target) {
    const issue = await resolveIssue(deps, ctx, target.issueId);
    return {
      parent: { kind: 'issue', team: teamAttrs(issue.team) },
      where: { issueId: issue.id },
      entityType: 'issue',
      entityId: issue.id,
      topic: `issue:${issue.id}`,
      label: identifierOf(issue),
      creatorId: issue.creatorId,
    };
  }
  if ('documentId' in target) {
    const doc = await deps.db.document.findFirst({
      where: { id: target.documentId, organizationId: ctx.orgId, deletedAt: null },
      select: {
        id: true,
        title: true,
        createdById: true,
        space: {
          select: {
            id: true,
            visibility: true,
            createdById: true,
            members: {
              where: { userId: ctx.principal.userId },
              select: { userId: true, role: true },
            },
          },
        },
      },
    });
    if (!doc) throw new NotFoundError('Document');
    const space = spaceAttrs(doc.space, ctx.principal.userId);
    assertCan(ctx.principal, 'read', { kind: 'document', space }, 'Document');
    return {
      parent: { kind: 'document', space },
      where: { documentId: doc.id },
      entityType: 'document',
      entityId: doc.id,
      topic: `document:${doc.id}`,
      label: doc.title || 'Untitled',
      creatorId: doc.createdById,
    };
  }
  const update = await deps.db.projectUpdate.findFirst({
    where: { id: target.projectUpdateId, organizationId: ctx.orgId, deletedAt: null },
    select: {
      id: true,
      authorId: true,
      project: { select: { id: true, name: true, deletedAt: true, ...PROJECT_ATTR_SELECT } },
    },
  });
  if (!update || update.project.deletedAt) throw new NotFoundError('Project update');
  const project = projectAttrs(update.project);
  assertCan(ctx.principal, 'read', { kind: 'project', project }, 'Project update');
  return {
    parent: { kind: 'projectUpdate', project },
    where: { projectUpdateId: update.id },
    entityType: 'projectUpdate',
    entityId: update.id,
    topic: `project:${update.project.id}`,
    label: update.project.name,
    creatorId: update.authorId,
  };
}

const COMMENT_SELECT = {
  id: true,
  parentId: true,
  body: true,
  createdAt: true,
  editedAt: true,
  deletedAt: true,
  authorId: true,
  author: { select: USER_SUMMARY_SELECT },
  reactions: { select: { emoji: true, userId: true }, orderBy: { createdAt: 'asc' as const } },
  _count: { select: { replies: { where: { deletedAt: null } } } },
} as const;

type CommentRow = {
  id: string;
  parentId: string | null;
  body: unknown;
  createdAt: Date;
  editedAt: Date | null;
  deletedAt: Date | null;
  author: { id: string; name: string; avatarUrl: string | null } | null;
  reactions: { emoji: string; userId: string }[];
  _count: { replies: number };
};

function commentDto(c: CommentRow): CommentDto {
  return {
    id: c.id,
    parentId: c.parentId,
    author: userSummary(c.author),
    body: c.deletedAt ? null : (c.body ?? null),
    createdAt: iso(c.createdAt),
    editedAt: isoOrNull(c.editedAt),
    deletedAt: isoOrNull(c.deletedAt),
    reactions: c.deletedAt ? [] : summarizeReactions(c.reactions),
    replyCount: c._count.replies,
  };
}

export async function listComments(
  deps: CoreDeps,
  ctx: OrgContext,
  target: CommentTarget,
): Promise<CommentDto[]> {
  const t = await resolveTarget(deps, ctx, target);
  const rows = await deps.db.comment.findMany({
    where: { organizationId: ctx.orgId, ...t.where },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: 1000,
    select: COMMENT_SELECT,
  });
  // Deleted comments without replies disappear; with replies they remain as tombstones.
  return rows.filter((c) => !c.deletedAt || c._count.replies > 0).map(commentDto);
}

export async function createComment(
  deps: CoreDeps,
  ctx: OrgContext,
  target: CommentTarget,
  input: {
    body: RichTextDoc;
    parentId?: string | undefined;
    clientMutationId?: string | undefined;
  },
): Promise<CommentDto> {
  const t = await resolveTarget(deps, ctx, target);
  assertCan(ctx.principal, 'create', { kind: 'comment', parent: t.parent }, 'Comment');
  if (input.clientMutationId) {
    const existing = await deps.db.comment.findFirst({
      where: {
        authorId: ctx.principal.userId,
        clientMutationId: input.clientMutationId,
        organizationId: ctx.orgId,
      },
      select: COMMENT_SELECT,
    });
    if (existing) return commentDto(existing);
  }
  const text = richTextToPlainText(input.body);
  if (text.trim().length === 0 && !JSON.stringify(input.body).includes('"image"'))
    throw new ValidationError('Comment is empty', [{ path: ['body'], message: 'Empty comment' }]);
  const mentions = extractMentionedUserIds(input.body);

  try {
    const row = await transact(deps.db, async (tx, uow) => {
      if (input.parentId) {
        const parent = await tx.comment.findFirst({
          where: { id: input.parentId, organizationId: ctx.orgId, ...t.where },
          select: { id: true, parentId: true, deletedAt: true },
        });
        if (!parent)
          throw new ValidationError('Unknown parent comment', [
            { path: ['parentId'], message: 'Parent comment does not exist here' },
          ]);
        if (parent.parentId)
          throw new ValidationError('Replies cannot be nested', [
            { path: ['parentId'], message: 'Reply to the thread root instead' },
          ]);
      }
      const created = await tx.comment.create({
        data: {
          organizationId: ctx.orgId,
          ...t.where,
          parentId: input.parentId ?? null,
          authorId: ctx.principal.userId,
          body: asJson(input.body),
          bodyText: text,
          clientMutationId: input.clientMutationId ?? null,
        },
        select: COMMENT_SELECT,
      });
      if (t.entityType === 'issue') {
        await tx.issueSubscriber.createMany({
          data: [{ organizationId: ctx.orgId, issueId: t.entityId, userId: ctx.principal.userId }],
          skipDuplicates: true,
        });
        await recordActivity(tx, {
          orgId: ctx.orgId,
          actor: ctx.actor,
          entityType: 'issue',
          entityId: t.entityId,
          action: 'comment.created',
          metadata: { commentId: created.id },
        });
      }
      await recordEvent(tx, ctx.orgId, ctx.actor, {
        type: 'comment.created',
        entityType: 'comment',
        entityId: created.id,
        payload: {
          commentId: created.id,
          targetType: t.entityType,
          targetId: t.entityId,
          targetLabel: t.label,
          parentId: input.parentId ?? null,
          mentions,
          excerpt: text.slice(0, 280),
        },
      });
      const event = realtimeEvent(
        'comment.created',
        ctx.orgId,
        ctx.actor.userId,
        { targetType: t.entityType, targetId: t.entityId, comment: commentDto(created) },
        deps.now(),
      );
      uow.afterCommit(() => deps.realtime.publish(t.topic, event));
      return created;
    });
    return commentDto(row);
  } catch (err) {
    if (input.clientMutationId && isUniqueViolation(err)) {
      const existing = await deps.db.comment.findFirst({
        where: { authorId: ctx.principal.userId, clientMutationId: input.clientMutationId },
        select: COMMENT_SELECT,
      });
      if (existing) return commentDto(existing);
    }
    throw err;
  }
}

async function loadComment(deps: CoreDeps, ctx: OrgContext, id: string) {
  const comment = await deps.db.comment.findFirst({
    where: { id, organizationId: ctx.orgId },
    select: {
      ...COMMENT_SELECT,
      issueId: true,
      documentId: true,
      projectUpdateId: true,
      bodyText: true,
    },
  });
  if (!comment) throw new NotFoundError('Comment');
  const target: CommentTarget = comment.issueId
    ? { issueId: comment.issueId }
    : comment.documentId
      ? { documentId: comment.documentId }
      : { projectUpdateId: comment.projectUpdateId as string };
  const t = await resolveTarget(deps, ctx, target);
  return { comment, t };
}

export async function updateComment(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  body: RichTextDoc,
): Promise<CommentDto> {
  const { comment, t } = await loadComment(deps, ctx, id);
  if (comment.deletedAt) throw new NotFoundError('Comment');
  assertCan(
    ctx.principal,
    'update',
    { kind: 'comment', parent: t.parent, comment: { authorId: comment.authorId } },
    'Comment',
  );
  const text = richTextToPlainText(body);
  if (text.trim().length === 0)
    throw new ValidationError('Comment is empty', [{ path: ['body'], message: 'Empty comment' }]);
  const before = new Set(extractMentionedUserIds(comment.body as RichTextDoc | null));
  const mentionsAdded = extractMentionedUserIds(body).filter((m) => !before.has(m));
  const row = await transact(deps.db, async (tx, uow) => {
    const updated = await tx.comment.update({
      where: { id },
      data: { body: asJson(body), bodyText: text, editedAt: deps.now() },
      select: COMMENT_SELECT,
    });
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: 'comment.updated',
      entityType: 'comment',
      entityId: id,
      payload: {
        commentId: id,
        targetType: t.entityType,
        targetId: t.entityId,
        targetLabel: t.label,
        mentions: mentionsAdded,
        excerpt: text.slice(0, 280),
      },
    });
    const event = realtimeEvent(
      'comment.updated',
      ctx.orgId,
      ctx.actor.userId,
      { targetType: t.entityType, targetId: t.entityId, comment: commentDto(updated) },
      deps.now(),
    );
    uow.afterCommit(() => deps.realtime.publish(t.topic, event));
    return updated;
  });
  return commentDto(row);
}

export async function deleteComment(deps: CoreDeps, ctx: OrgContext, id: string): Promise<void> {
  const { comment, t } = await loadComment(deps, ctx, id);
  if (comment.deletedAt) return;
  assertCan(
    ctx.principal,
    'delete',
    { kind: 'comment', parent: t.parent, comment: { authorId: comment.authorId } },
    'Comment',
  );
  await transact(deps.db, async (tx, uow) => {
    await tx.comment.update({
      where: { id },
      data: { deletedAt: deps.now(), body: Prisma.DbNull, bodyText: '' },
    });
    await tx.commentReaction.deleteMany({ where: { commentId: id } });
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: 'comment.deleted',
      entityType: 'comment',
      entityId: id,
      payload: { commentId: id, targetType: t.entityType, targetId: t.entityId },
    });
    const event = realtimeEvent(
      'comment.deleted',
      ctx.orgId,
      ctx.actor.userId,
      { targetType: t.entityType, targetId: t.entityId, commentId: id },
      deps.now(),
    );
    uow.afterCommit(() => deps.realtime.publish(t.topic, event));
  });
}

export async function setCommentReaction(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  emoji: string,
  on: boolean,
): Promise<CommentDto> {
  const { comment, t } = await loadComment(deps, ctx, id);
  if (comment.deletedAt) throw new NotFoundError('Comment');
  // Reacting is a lightweight form of participation: same permission as commenting.
  assertCan(ctx.principal, 'create', { kind: 'comment', parent: t.parent }, 'Comment');
  if (on) {
    try {
      await deps.db.commentReaction.create({
        data: { organizationId: ctx.orgId, commentId: id, userId: ctx.principal.userId, emoji },
      });
    } catch (err) {
      if (!isUniqueViolation(err)) throw err; // already reacted: idempotent
    }
  } else {
    await deps.db.commentReaction.deleteMany({
      where: { commentId: id, userId: ctx.principal.userId, emoji },
    });
  }
  const row = await deps.db.comment.findUniqueOrThrow({ where: { id }, select: COMMENT_SELECT });
  const dto = commentDto(row);
  await deps.realtime.publish(
    t.topic,
    realtimeEvent(
      'comment.updated',
      ctx.orgId,
      ctx.actor.userId,
      { targetType: t.entityType, targetId: t.entityId, comment: dto },
      deps.now(),
    ),
  );
  return dto;
}
