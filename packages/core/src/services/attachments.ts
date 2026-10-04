import { Readable } from 'node:stream';
import { uuidv7, type DbOrTx } from '@nexus/db';
import { LIMITS } from '@nexus/shared';
import type { AttachmentDto } from '@nexus/shared/schemas';
import {
  assertCan,
  canDo,
  channelAttrs,
  PROJECT_ATTR_SELECT,
  projectAttrs,
  teamAttrs,
} from '../authz.js';
import type { OrgContext } from '../context.js';
import type { CoreDeps } from '../deps.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../errors.js';
import { iso, userSummary, USER_SUMMARY_SELECT } from '../presenters.js';
import { enforceRateLimit, RATE_LIMITS } from '../rate-limit.js';
import {
  ALLOWED_UPLOAD_TYPES,
  contentDisposition,
  sanitizeFilename,
  validateUpload,
} from '../storage.js';
import { loadDocument } from './docs.js';
import { resolveIssue } from './issues/common.js';

/*
 * Attachments.
 *
 * Upload: the stream is size-capped while it is written (never buffered whole), its
 * declared type, extension and magic bytes must agree, and SVG/HTML are refused. Files
 * live under server-generated keys; the original filename is metadata only.
 *
 * Two-step linking: files are uploaded first (unlinked, visible only to the uploader)
 * and claimed by the message/comment/issue that references them. Unclaimed uploads are
 * purged by a scheduled job.
 *
 * Download: authorized against the *current* parent resource on every request and
 * served with `nosniff`, a sandboxing CSP and `Content-Disposition: attachment` for all
 * non-image types, so an uploaded file can never execute in the app's origin.
 */

export type AttachmentTargetType = 'ISSUE' | 'COMMENT' | 'DOCUMENT' | 'MESSAGE' | 'PROJECT_UPDATE';

const TARGET_COLUMN = {
  ISSUE: 'issueId',
  COMMENT: 'commentId',
  DOCUMENT: 'documentId',
  MESSAGE: 'messageId',
  PROJECT_UPDATE: 'projectUpdateId',
} as const satisfies Record<AttachmentTargetType, string>;

const ATTACHMENT_SELECT = {
  id: true,
  filename: true,
  contentType: true,
  size: true,
  storageKey: true,
  checksum: true,
  uploaderId: true,
  createdAt: true,
  deletedAt: true,
  targetType: true,
  issueId: true,
  commentId: true,
  documentId: true,
  messageId: true,
  projectUpdateId: true,
  uploader: { select: USER_SUMMARY_SELECT },
} as const;

type AttachmentRow = {
  id: string;
  filename: string;
  contentType: string;
  size: number;
  storageKey: string;
  checksum: string;
  uploaderId: string | null;
  createdAt: Date;
  deletedAt: Date | null;
  targetType: AttachmentTargetType | null;
  issueId: string | null;
  commentId: string | null;
  documentId: string | null;
  messageId: string | null;
  projectUpdateId: string | null;
  uploader: { id: string; name: string; avatarUrl: string | null } | null;
};

function targetIdOf(a: AttachmentRow): string | null {
  return a.targetType ? a[TARGET_COLUMN[a.targetType]] : null;
}

export function attachmentUrl(orgId: string, attachmentId: string): string {
  return `/api/v1/orgs/${orgId}/attachments/${attachmentId}/content`;
}

function attachmentDto(orgId: string, a: AttachmentRow): AttachmentDto {
  return {
    id: a.id,
    filename: a.filename,
    contentType: a.contentType,
    size: a.size,
    url: attachmentUrl(orgId, a.id),
    uploadedBy: userSummary(a.uploader),
    createdAt: iso(a.createdAt),
    targetType: a.targetType,
    targetId: targetIdOf(a),
  };
}

// ---------------------------------------------------------------------------
// Target authorization
// ---------------------------------------------------------------------------

interface TargetAccess {
  /** Read access is enforced by the loaders (they throw NotFound when hidden). */
  canWrite: boolean;
}

/** Loads the parent resource with the caller's permissions; throws NotFound if hidden. */
async function accessTarget(
  deps: CoreDeps,
  ctx: OrgContext,
  type: AttachmentTargetType,
  id: string,
): Promise<TargetAccess> {
  const p = ctx.principal;
  switch (type) {
    case 'ISSUE': {
      const issue = await resolveIssue(deps, ctx, id);
      return {
        canWrite: canDo(p, 'update', {
          kind: 'issue',
          team: teamAttrs(issue.team),
          issue: { creatorId: issue.creatorId },
        }),
      };
    }
    case 'DOCUMENT': {
      const doc = await loadDocument(deps, ctx, id);
      return {
        canWrite: canDo(p, 'update', {
          kind: 'document',
          space: doc.spaceRef,
          document: { createdById: doc.createdById },
        }),
      };
    }
    case 'COMMENT': {
      const comment = await deps.db.comment.findFirst({
        where: { id, organizationId: ctx.orgId, deletedAt: null },
        select: { authorId: true, issueId: true, documentId: true, projectUpdateId: true },
      });
      if (!comment) throw new NotFoundError('Comment');
      if (comment.issueId) {
        const issue = await resolveIssue(deps, ctx, comment.issueId);
        return {
          canWrite: canDo(p, 'update', {
            kind: 'comment',
            parent: { kind: 'issue', team: teamAttrs(issue.team) },
            comment: { authorId: comment.authorId },
          }),
        };
      }
      if (comment.documentId) {
        const doc = await loadDocument(deps, ctx, comment.documentId);
        return {
          canWrite: canDo(p, 'update', {
            kind: 'comment',
            parent: { kind: 'document', space: doc.spaceRef },
            comment: { authorId: comment.authorId },
          }),
        };
      }
      const { project } = await projectOfUpdate(deps, ctx, comment.projectUpdateId as string);
      return {
        canWrite: canDo(p, 'update', {
          kind: 'comment',
          parent: { kind: 'projectUpdate', project },
          comment: { authorId: comment.authorId },
        }),
      };
    }
    case 'MESSAGE': {
      const message = await deps.db.message.findFirst({
        where: { id, organizationId: ctx.orgId, deletedAt: null },
        select: {
          authorId: true,
          channel: {
            select: {
              id: true,
              type: true,
              archivedAt: true,
              members: { where: { userId: p.userId }, select: { role: true } },
            },
          },
        },
      });
      if (!message) throw new NotFoundError('Message');
      const channel = channelAttrs(message.channel, message.channel.members[0] ?? null);
      assertCan(p, 'read', { kind: 'channel', channel }, 'Message');
      return {
        canWrite: canDo(p, 'update', {
          kind: 'message',
          channel,
          message: { authorId: message.authorId },
        }),
      };
    }
    case 'PROJECT_UPDATE': {
      const { authorId, project } = await projectOfUpdate(deps, ctx, id);
      // Posting an update requires project write access; attaching to it is editing it.
      return {
        canWrite: authorId === p.userId && canDo(p, 'update', { kind: 'project', project }),
      };
    }
  }
}

async function projectOfUpdate(deps: CoreDeps, ctx: OrgContext, projectUpdateId: string) {
  const update = await deps.db.projectUpdate.findFirst({
    where: { id: projectUpdateId, organizationId: ctx.orgId, deletedAt: null },
    select: { authorId: true, project: { select: { deletedAt: true, ...PROJECT_ATTR_SELECT } } },
  });
  if (!update || update.project.deletedAt) throw new NotFoundError('Project update');
  const project = projectAttrs(update.project);
  assertCan(ctx.principal, 'read', { kind: 'project', project }, 'Project update');
  return { authorId: update.authorId, project };
}

// ---------------------------------------------------------------------------
// Upload
// ---------------------------------------------------------------------------

/** Reads the first `n` bytes of a stream and returns them with an equivalent full stream. */
async function peek(body: Readable, n: number): Promise<{ head: Buffer; stream: Readable }> {
  const iterator = body[Symbol.asyncIterator]() as AsyncIterator<Buffer | string>;
  const chunks: Buffer[] = [];
  let length = 0;
  let done = false;
  while (length < n) {
    const next = await iterator.next();
    if (next.done) {
      done = true;
      break;
    }
    const chunk = typeof next.value === 'string' ? Buffer.from(next.value) : next.value;
    chunks.push(chunk);
    length += chunk.length;
  }
  const head = Buffer.concat(chunks);
  async function* rest(): AsyncGenerator<Buffer> {
    if (head.length > 0) yield head;
    if (done) return;
    for (;;) {
      const next = await iterator.next();
      if (next.done) return;
      yield typeof next.value === 'string' ? Buffer.from(next.value) : next.value;
    }
  }
  return { head: head.subarray(0, n), stream: Readable.from(rest()) };
}

export interface UploadInput {
  filename: string;
  contentType: string;
  body: Readable;
}

export async function uploadAttachment(
  deps: CoreDeps,
  ctx: OrgContext,
  input: UploadInput,
  target?: { type: AttachmentTargetType; id: string } | undefined,
): Promise<AttachmentDto> {
  if (ctx.principal.role === 'VIEWER') throw new ForbiddenError('Viewers cannot upload files');
  await enforceRateLimit(deps.rateLimiter, RATE_LIMITS.uploads, ctx.principal.userId);
  if (target) {
    const access = await accessTarget(deps, ctx, target.type, target.id);
    if (!access.canWrite) throw new ForbiddenError('You cannot attach files here');
  }
  const filename = sanitizeFilename(input.filename);
  const { head, stream } = await peek(input.body, 4100);
  const check = validateUpload(filename, input.contentType, head);
  const id = uuidv7();
  const storageKey = `attachments/${ctx.orgId}/${id}`;
  const stored = await deps.storage.put(storageKey, stream, {
    maxBytes: LIMITS.attachmentMaxBytes,
  });
  if (stored.size === 0) {
    await deps.storage.delete(storageKey);
    throw ValidationError.field('file', 'The file is empty');
  }
  try {
    const row = await deps.db.attachment.create({
      data: {
        id,
        organizationId: ctx.orgId,
        uploaderId: ctx.principal.userId,
        storageKey,
        filename,
        contentType: check.contentType,
        size: stored.size,
        checksum: stored.checksum,
        ...(target ? { targetType: target.type, [TARGET_COLUMN[target.type]]: target.id } : {}),
      },
      select: ATTACHMENT_SELECT,
    });
    deps.metrics.increment('attachments_uploaded_total');
    return attachmentDto(ctx.orgId, row as AttachmentRow);
  } catch (err) {
    await deps.storage.delete(storageKey);
    throw err;
  }
}

/**
 * Links unlinked uploads of the caller to a newly created resource. Only the uploader
 * can claim a file, and only once — an attachment id seen elsewhere cannot be re-used
 * to pull a file into a conversation its uploader did not intend.
 */
export async function claimAttachments(
  tx: DbOrTx,
  ctx: OrgContext,
  ids: readonly string[],
  target: { type: AttachmentTargetType; id: string },
): Promise<void> {
  const unique = [...new Set(ids.map((id) => id.toLowerCase()))];
  if (unique.length === 0) return;
  const res = await tx.attachment.updateMany({
    where: {
      id: { in: unique },
      organizationId: ctx.orgId,
      uploaderId: ctx.principal.userId,
      targetType: null,
      deletedAt: null,
    },
    data: { targetType: target.type, [TARGET_COLUMN[target.type]]: target.id },
  });
  if (res.count !== unique.length)
    throw ValidationError.field(
      'attachmentIds',
      'One or more attachments are invalid or already used',
    );
}

async function loadAttachment(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<{ row: AttachmentRow; canWrite: boolean }> {
  const row = (await deps.db.attachment.findFirst({
    where: { id, organizationId: ctx.orgId, deletedAt: null },
    select: ATTACHMENT_SELECT,
  })) as AttachmentRow | null;
  if (!row) throw new NotFoundError('Attachment');
  const targetId = targetIdOf(row);
  if (!row.targetType || !targetId) {
    // Unlinked uploads are private to their uploader.
    if (row.uploaderId !== ctx.principal.userId) throw new NotFoundError('Attachment');
    return { row, canWrite: true };
  }
  const access = await accessTarget(deps, ctx, row.targetType, targetId);
  return { row, canWrite: access.canWrite || row.uploaderId === ctx.principal.userId };
}

export async function getAttachment(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<AttachmentDto> {
  const { row } = await loadAttachment(deps, ctx, id);
  return attachmentDto(ctx.orgId, row);
}

export async function listAttachments(
  deps: CoreDeps,
  ctx: OrgContext,
  target: { type: AttachmentTargetType; id: string },
): Promise<AttachmentDto[]> {
  await accessTarget(deps, ctx, target.type, target.id);
  const rows = await deps.db.attachment.findMany({
    where: {
      organizationId: ctx.orgId,
      deletedAt: null,
      targetType: target.type,
      [TARGET_COLUMN[target.type]]: target.id,
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: 200,
    select: ATTACHMENT_SELECT,
  });
  return rows.map((r) => attachmentDto(ctx.orgId, r as AttachmentRow));
}

export interface AttachmentDownload {
  stream: Readable;
  size: number;
  headers: Record<string, string>;
}

/** Response headers that make serving user files safe in the app's origin. */
export function downloadHeaders(a: {
  filename: string;
  contentType: string;
  size: number;
  checksum?: string;
}): Record<string, string> {
  const inline =
    ALLOWED_UPLOAD_TYPES[a.contentType]?.inline === true && a.contentType.startsWith('image/');
  return {
    'content-type': a.contentType,
    'content-length': String(a.size),
    'content-disposition': contentDisposition(a.filename, inline),
    'x-content-type-options': 'nosniff',
    'content-security-policy':
      "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
    'cross-origin-resource-policy': 'same-origin',
    'cache-control': 'private, max-age=300',
    ...(a.checksum ? { etag: `"${a.checksum}"` } : {}),
  };
}

export async function openAttachment(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<AttachmentDownload> {
  const { row } = await loadAttachment(deps, ctx, id);
  const object = await deps.storage.get(row.storageKey);
  if (!object) {
    deps.logger.warn({ attachmentId: row.id }, 'attachment content missing from storage');
    throw new NotFoundError('Attachment');
  }
  return {
    stream: object.stream,
    size: object.size,
    headers: downloadHeaders({
      filename: row.filename,
      contentType: row.contentType,
      size: object.size,
      checksum: row.checksum,
    }),
  };
}

export async function deleteAttachment(deps: CoreDeps, ctx: OrgContext, id: string): Promise<void> {
  const { row, canWrite } = await loadAttachment(deps, ctx, id);
  if (!canWrite) throw new ForbiddenError('You cannot delete this attachment');
  await deps.db.attachment.update({ where: { id: row.id }, data: { deletedAt: deps.now() } });
  try {
    await deps.storage.delete(row.storageKey);
  } catch (err) {
    // The purge job retries files whose rows are soft-deleted.
    deps.logger.warn({ err, attachmentId: row.id }, 'attachment storage delete failed');
  }
}

/**
 * Scheduled cleanup: removes unlinked uploads older than `olderThan` and the content of
 * soft-deleted attachments. Returns the number of files removed.
 */
export async function purgeAttachments(
  deps: CoreDeps,
  olderThan: Date,
  batchSize = 200,
): Promise<number> {
  const rows = await deps.db.attachment.findMany({
    where: {
      OR: [
        { targetType: null, createdAt: { lt: olderThan } },
        { deletedAt: { not: null, lt: olderThan } },
      ],
    },
    select: { id: true, storageKey: true },
    take: batchSize,
  });
  let removed = 0;
  for (const r of rows) {
    try {
      await deps.storage.delete(r.storageKey);
      await deps.db.attachment.delete({ where: { id: r.id } });
      removed++;
    } catch (err) {
      deps.logger.warn({ err, attachmentId: r.id }, 'attachment purge failed');
    }
  }
  return removed;
}
