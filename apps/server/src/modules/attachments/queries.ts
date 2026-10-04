import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import type { Resource } from '@nexus/shared/authz';
import type { attachmentsContract, commentsContract } from '@nexus/shared/contracts';
import { formatRoom } from '@nexus/shared/realtime';
import { schema, type Executor } from '@nexus/db';
import { allowed, loadChannel, loadDocument, loadIssue } from '../../authz/resources';
import type { OrgContext } from '../../http/route';
import { NotFoundError } from '../../lib/errors';
import { loadTarget, targetOfRow } from '../comments/access';

type Attachment = attachmentsContract.Attachment;
type AttachmentTargetType = attachmentsContract.AttachmentTargetType;
type CommentAttachment = commentsContract.CommentAttachment;

export type AttachmentRow = typeof schema.attachments.$inferSelect;

export function targetOfAttachment(
  row: Pick<AttachmentRow, 'issueId' | 'commentId' | 'messageId' | 'documentId'>,
): { type: AttachmentTargetType; id: string } | null {
  if (row.issueId) return { type: 'issue', id: row.issueId };
  if (row.commentId) return { type: 'comment', id: row.commentId };
  if (row.messageId) return { type: 'message', id: row.messageId };
  if (row.documentId) return { type: 'document', id: row.documentId };
  return null;
}

/** Live attachments of the given comments, oldest first, grouped by comment id. */
export async function listCommentAttachments(
  db: Executor,
  orgId: string,
  commentIds: readonly string[],
): Promise<Map<string, CommentAttachment[]>> {
  const out = new Map<string, CommentAttachment[]>();
  if (commentIds.length === 0) return out;
  const a = schema.attachments;
  const rows = await db
    .select({
      id: a.id,
      commentId: a.commentId,
      filename: a.filename,
      contentType: a.contentType,
      sizeBytes: a.sizeBytes,
      createdAt: a.createdAt,
    })
    .from(a)
    .where(
      and(eq(a.organizationId, orgId), inArray(a.commentId, [...commentIds]), isNull(a.deletedAt)),
    )
    .orderBy(asc(a.createdAt), asc(a.id));
  for (const row of rows) {
    const list = out.get(row.commentId!) ?? [];
    list.push({
      id: row.id,
      filename: row.filename,
      contentType: row.contentType,
      sizeBytes: row.sizeBytes,
      createdAt: row.createdAt.toISOString(),
    });
    out.set(row.commentId!, list);
  }
  return out;
}

/** Soft-delete a comment's attachments (their files are purged by cleanupAttachments). */
export async function softDeleteCommentAttachments(
  tx: Executor,
  orgId: string,
  commentId: string,
  now: Date,
): Promise<void> {
  await tx
    .update(schema.attachments)
    .set({ deletedAt: now })
    .where(
      and(
        eq(schema.attachments.organizationId, orgId),
        eq(schema.attachments.commentId, commentId),
        isNull(schema.attachments.deletedAt),
      ),
    );
}

export interface AttachmentAccess {
  row: AttachmentRow;
  /**
   * Attachments reuse the `comment` authorization resource: like a comment, a file is a
   * contribution to a parent. Readable when the linked parent is readable (pending uploads:
   * only by their uploader); deletable by the uploader or an org admin/owner.
   */
  resource: Extract<Resource, { kind: 'comment' }>;
  /** Room of the linked issue/document (activity + realtime), when linked to one. */
  activity: {
    entityType: 'issue' | 'document';
    entityId: string;
    teamId: string | null;
    projectId: string | null;
    room: string;
  } | null;
}

async function parentReadable(
  db: Executor,
  org: OrgContext,
  row: AttachmentRow,
): Promise<{ readable: boolean; activity: AttachmentAccess['activity'] }> {
  const target = targetOfAttachment(row);
  if (!target) return { readable: false, activity: null };
  try {
    switch (target.type) {
      case 'issue': {
        const access = await loadIssue(db, org, target.id);
        return {
          readable: allowed(org, 'read', access.resource),
          activity: {
            entityType: 'issue',
            entityId: access.issue.id,
            teamId: access.team.id,
            projectId: access.issue.projectId,
            room: formatRoom('issue', access.issue.id),
          },
        };
      }
      case 'document': {
        const access = await loadDocument(db, org, target.id);
        return {
          readable: allowed(org, 'read', access.resource),
          activity: {
            entityType: 'document',
            entityId: access.document.id,
            teamId: null,
            projectId: access.document.projectId,
            room: formatRoom('doc', access.document.id),
          },
        };
      }
      case 'comment': {
        const [comment] = await db
          .select()
          .from(schema.comments)
          .where(and(eq(schema.comments.id, target.id), eq(schema.comments.organizationId, org.id)))
          .limit(1);
        if (!comment || comment.deletedAt) return { readable: false, activity: null };
        const ref = targetOfRow(comment);
        const access = await loadTarget(db, org, ref.type, ref.id);
        return { readable: access.readable, activity: null };
      }
      case 'message': {
        const [message] = await db
          .select({ channelId: schema.messages.channelId, deletedAt: schema.messages.deletedAt })
          .from(schema.messages)
          .where(and(eq(schema.messages.id, target.id), eq(schema.messages.organizationId, org.id)))
          .limit(1);
        if (!message || message.deletedAt) return { readable: false, activity: null };
        const channel = await loadChannel(db, org, message.channelId);
        return {
          readable: allowed(org, 'read', { kind: 'channel', channel: channel.ctx }),
          activity: null,
        };
      }
    }
  } catch (err) {
    if (err instanceof NotFoundError) return { readable: false, activity: null };
    throw err;
  }
}

/**
 * Load an attachment (tenant-scoped, not deleted) with its authorization resource. Callers
 * `authorize(org, action, access.resource, 'Attachment')`; unreadable ⇒ 404.
 */
export async function loadAttachment(
  db: Executor,
  org: OrgContext,
  attachmentId: string,
  options: { forUpdate?: boolean } = {},
): Promise<AttachmentAccess> {
  const query = db
    .select()
    .from(schema.attachments)
    .where(
      and(
        eq(schema.attachments.id, attachmentId),
        eq(schema.attachments.organizationId, org.id),
        isNull(schema.attachments.deletedAt),
      ),
    )
    .limit(1);
  const [row] = options.forUpdate ? await query.for('update') : await query;
  if (!row) throw new NotFoundError('Attachment');
  const isUploader = row.uploaderId !== null && row.uploaderId === org.subject.userId;
  const parent =
    row.status === 'pending'
      ? { readable: isUploader, activity: null }
      : await parentReadable(db, org, row);
  return {
    row,
    activity: parent.activity,
    resource: {
      kind: 'comment',
      parentReadable: parent.readable,
      // Not used for read/delete decisions on an existing attachment.
      parentCommentable: false,
      isAuthor: isUploader,
    },
  };
}

export function downloadUrlOf(orgId: string, attachmentId: string): string {
  return `/api/v1/orgs/${orgId}/attachments/${attachmentId}/download`;
}

export async function toAttachmentDto(db: Executor, row: AttachmentRow): Promise<Attachment> {
  const [uploader] = row.uploaderId
    ? await db
        .select({ id: schema.users.id, name: schema.users.name, avatarUrl: schema.users.avatarUrl })
        .from(schema.users)
        .where(eq(schema.users.id, row.uploaderId))
        .limit(1)
    : [];
  return attachmentDtoOf(row, uploader ?? null);
}

/** DTO from a row and its (already loaded) uploader summary. */
export function attachmentDtoOf(row: AttachmentRow, uploader: Attachment['uploader']): Attachment {
  return {
    id: row.id,
    filename: row.filename,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    sha256: row.sha256,
    status: row.status,
    target: targetOfAttachment(row),
    uploader: uploader ?? null,
    createdAt: row.createdAt.toISOString(),
    downloadUrl: downloadUrlOf(row.organizationId, row.id),
  };
}
