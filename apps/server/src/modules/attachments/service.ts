import { createHash } from 'node:crypto';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import type { FastifyRequest } from 'fastify';
import type { Multipart, MultipartFile } from '@fastify/multipart';
import { fileTypeFromBuffer, fileTypeFromStream } from 'file-type';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { LIMITS } from '@nexus/shared';
import { attachmentsContract } from '@nexus/shared/contracts';
import { formatRoom } from '@nexus/shared/realtime';
import { schema, uuidv7, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { recordActivity } from '../../events/activity';
import type { EventActor } from '../../events/outbox';
import { authorize, loadDocument, loadIssue } from '../../authz/resources';
import type { OrgContext } from '../../http/route';
import { AppError, NotFoundError, ValidationError } from '../../lib/errors';
import { StorageSizeExceededError, type StorageDriver } from '../../storage/driver';
import {
  claimedKind,
  decideKind,
  KINDS,
  sanitizeFilename,
  storageKeyFor,
  withExtension,
  type AttachmentKind,
} from './filetypes';
import { afterTimeCursor, cursorKeyOf, decodeTimeCursor, timePage } from '../activity/keyset';
import { attachmentDtoOf, loadAttachment, toAttachmentDto, type AttachmentAccess } from './queries';

type Attachment = attachmentsContract.Attachment;
type UploadTarget = attachmentsContract.UploadTarget;
type Page<T> = { data: T[]; pageInfo: { nextCursor: string | null; hasMore: boolean } };
const { uploadTargetSchema } = attachmentsContract;

/** Bytes kept in memory for sniffing; files up to this size are sniffed without a re-read. */
const HEAD_BYTES = 64 * 1024;

interface LinkTarget {
  type: 'issue' | 'document';
  id: string;
  activity: { entityType: 'issue' | 'document'; teamId: string | null; projectId: string | null };
  room: string;
}

function tooLarge(): AppError {
  return new AppError(
    'payload_too_large',
    `File exceeds the maximum size of ${Math.floor(LIMITS.attachmentBytesMax / (1024 * 1024))} MB`,
    { maxBytes: LIMITS.attachmentBytesMax },
  );
}

function unsupported(message: string, reason: string): AppError {
  return new AppError('unsupported_media_type', message, { reason });
}

function fieldValue(fields: MultipartFile['fields'], name: string): string | undefined {
  const entry: Multipart | Multipart[] | undefined = fields[name];
  const first = Array.isArray(entry) ? entry[0] : entry;
  return first && first.type === 'field' && typeof first.value === 'string'
    ? first.value
    : undefined;
}

/** Target from the query string, or from form fields that precede the file part. */
function resolveTarget(query: UploadTarget, part: MultipartFile): UploadTarget {
  const fromFields = uploadTargetSchema.safeParse({
    targetType: fieldValue(part.fields, 'targetType'),
    targetId: fieldValue(part.fields, 'targetId'),
  });
  if (!fromFields.success)
    throw new ValidationError('Invalid upload target', [
      {
        path: 'body.targetType',
        message: 'targetType must be issue|document with a uuid targetId',
      },
    ]);
  const fields = fromFields.data;
  if (fields.targetType === undefined) return query;
  if (
    query.targetType !== undefined &&
    (query.targetType !== fields.targetType || query.targetId !== fields.targetId)
  )
    throw new ValidationError('Conflicting upload targets in query and form fields');
  return fields;
}

/**
 * Authorize the upload. With a target, attaching a file is a contribution to that issue or
 * document (the `comment` action: viewers and guests outside the team/space are refused).
 * Without a target the upload is inert until linked by content the caller may write, so any
 * member may stage one (the scope check still applies to API keys).
 */
async function authorizeUpload(
  db: Executor,
  org: OrgContext,
  target: UploadTarget,
): Promise<LinkTarget | null> {
  if (target.targetType === undefined || target.targetId === undefined) {
    authorize(
      org,
      'create',
      { kind: 'comment', parentReadable: true, parentCommentable: true, isAuthor: true },
      'Attachment',
    );
    return null;
  }
  if (target.targetType === 'issue') {
    const access = await loadIssue(db, org, target.targetId);
    authorize(org, 'read', access.resource, 'Issue');
    if (access.issue.archivedAt)
      throw new AppError('unprocessable', 'Issue is archived', { reason: 'archived' });
    authorize(org, 'comment', access.resource, 'Issue');
    return {
      type: 'issue',
      id: access.issue.id,
      activity: { entityType: 'issue', teamId: access.team.id, projectId: access.issue.projectId },
      room: formatRoom('issue', access.issue.id),
    };
  }
  const access = await loadDocument(db, org, target.targetId);
  authorize(org, 'read', access.resource, 'Document');
  if (access.document.archivedAt)
    throw new AppError('unprocessable', 'Document is archived', { reason: 'archived' });
  authorize(org, 'comment', access.resource, 'Document');
  return {
    type: 'document',
    id: access.document.id,
    activity: { entityType: 'document', teamId: null, projectId: access.document.projectId },
    room: formatRoom('doc', access.document.id),
  };
}

interface Received {
  sizeBytes: number;
  sha256: string;
  head: Buffer;
}

/**
 * Stream the part into storage while hashing it and keeping its first bytes. The size limit
 * is enforced while streaming (busboy truncation and the storage driver's own byte count).
 */
async function receive(
  storage: StorageDriver,
  key: string,
  part: MultipartFile,
): Promise<Received> {
  const hash = createHash('sha256');
  const head: Buffer[] = [];
  let headLength = 0;
  const tap = new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      hash.update(chunk);
      if (headLength < HEAD_BYTES) {
        const piece = chunk.subarray(0, HEAD_BYTES - headLength);
        head.push(piece);
        headLength += piece.length;
      }
      callback(null, chunk);
    },
  });
  const [piped, stored] = await Promise.allSettled([
    pipeline(part.file, tap),
    storage.put(key, tap, {
      contentType: 'application/octet-stream',
      sizeLimitBytes: LIMITS.attachmentBytesMax,
    }),
  ]);
  if (part.file.truncated) throw tooLarge();
  if (stored.status === 'rejected') {
    if (stored.reason instanceof StorageSizeExceededError) throw tooLarge();
    throw stored.reason;
  }
  if (piped.status === 'rejected') throw piped.reason;
  return {
    sizeBytes: stored.value.sizeBytes,
    sha256: hash.digest('hex'),
    head: Buffer.concat(head),
  };
}

async function sniff(
  storage: StorageDriver,
  key: string,
  received: Received,
): Promise<string | undefined> {
  try {
    if (received.sizeBytes <= HEAD_BYTES) return (await fileTypeFromBuffer(received.head))?.ext;
    // Larger files: let file-type read as far as it needs (OOXML detection walks zip entries).
    const stream = await storage.get(key);
    try {
      const web = Readable.toWeb(stream) as WebReadableStream<Uint8Array>;
      return (await fileTypeFromStream(web))?.ext;
    } finally {
      stream.destroy();
    }
  } catch {
    // Malformed containers are treated as unrecognized (and then fail the text check).
    return undefined;
  }
}

async function discard(ctx: AppContext, key: string): Promise<void> {
  try {
    await ctx.storage.delete(key);
  } catch (err) {
    ctx.logger.warn({ err, key }, 'failed to delete rejected upload');
  }
}

/** POST /attachments — validate, stream to storage, sniff, then record the row. */
export async function uploadAttachment(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  req: FastifyRequest,
  query: UploadTarget,
): Promise<Attachment> {
  if (!req.isMultipart())
    throw new AppError('unsupported_media_type', 'Expected multipart/form-data with a "file" part');
  const part = await req.file({ limits: { fileSize: LIMITS.attachmentBytesMax, files: 1 } });
  if (!part)
    throw new ValidationError('A file is required', [{ path: 'body.file', message: 'Required' }]);
  let consumed = false;
  try {
    if (part.fieldname !== 'file')
      throw new ValidationError('The file must be sent in the "file" field', [
        { path: `body.${part.fieldname.slice(0, 32)}`, message: 'Unexpected file field' },
      ]);
    const link = await authorizeUpload(ctx.db, org, resolveTarget(query, part));
    const filename = sanitizeFilename(part.filename);
    const claim = claimedKind(filename, part.mimetype);
    if (!claim.ok) throw unsupported(claim.message, claim.reason);

    const now = ctx.clock.now();
    const key = storageKeyFor(org.id, now, uuidv7());
    consumed = true;
    const received = await receive(ctx.storage, key, part).catch(async (err: unknown) => {
      await discard(ctx, key);
      throw err;
    });

    let kind: AttachmentKind;
    try {
      if (received.sizeBytes === 0)
        throw new ValidationError('The file is empty', [{ path: 'body.file', message: 'Empty' }]);
      const decision = decideKind(claim.kind, await sniff(ctx.storage, key, received), {
        head: received.head,
        complete: received.sizeBytes <= HEAD_BYTES,
      });
      if (!decision.ok) throw unsupported(decision.message, decision.reason);
      kind = decision.kind;
    } catch (err) {
      await discard(ctx, key);
      throw err;
    }

    try {
      return await inTransaction(ctx, async (tx, hooks) => {
        const [row] = await tx
          .insert(schema.attachments)
          .values({
            organizationId: org.id,
            uploaderId: org.subject.userId,
            storageKey: key,
            filename: withExtension(filename, kind),
            contentType: KINDS[kind].mime,
            sizeBytes: received.sizeBytes,
            sha256: received.sha256,
            status: link ? 'linked' : 'pending',
            ...(link?.type === 'issue' ? { issueId: link.id } : {}),
            ...(link?.type === 'document' ? { documentId: link.id } : {}),
          })
          .returning();
        const dto = await toAttachmentDto(tx, row!);
        if (link) {
          await recordActivity(tx, {
            organizationId: org.id,
            actor,
            entityType: link.activity.entityType,
            entityId: link.id,
            teamId: link.activity.teamId,
            projectId: link.activity.projectId,
            action: 'attachment_added',
            changes: { attachment: { from: null, to: dto.filename } },
          });
          hooks.afterCommit(() =>
            ctx.realtime.publish([link.room], {
              type: 'attachment.created',
              orgId: org.id,
              actorId: org.subject.userId,
              data: { attachment: dto },
            }),
          );
        }
        return dto;
      });
    } catch (err) {
      await discard(ctx, key);
      throw err;
    }
  } finally {
    // Let busboy finish the request when we bailed out before reading the file.
    if (!consumed) part.file.resume();
  }
}

export async function getAttachment(
  ctx: AppContext,
  org: OrgContext,
  attachmentId: string,
): Promise<{ access: AttachmentAccess; dto: Attachment }> {
  const access = await loadAttachment(ctx.db, org, attachmentId);
  authorize(org, 'read', access.resource, 'Attachment');
  return { access, dto: await toAttachmentDto(ctx.db, access.row) };
}

/**
 * Files uploaded directly to an issue (targetType=issue), oldest first (keyset on created_at,
 * id). Readers of the issue may list them; comment attachments are listed on their comments.
 */
export async function listIssueAttachments(
  ctx: AppContext,
  org: OrgContext,
  issueRef: string,
  query: { cursor?: string; limit: number },
): Promise<Page<Attachment>> {
  const { issue, resource } = await loadIssue(ctx.db, org, issueRef);
  authorize(org, 'read', resource, 'Issue');
  const a = schema.attachments;
  const cursor = decodeTimeCursor(query.cursor);
  const rows = await ctx.db
    .select({
      row: a,
      cursorAt: cursorKeyOf(a.createdAt),
      uploaderName: schema.users.name,
      uploaderAvatarUrl: schema.users.avatarUrl,
    })
    .from(a)
    .leftJoin(schema.users, eq(schema.users.id, a.uploaderId))
    .where(
      and(
        eq(a.organizationId, org.id),
        eq(a.issueId, issue.id),
        isNull(a.deletedAt),
        afterTimeCursor(a.createdAt, a.id, cursor, 'asc'),
      ),
    )
    .orderBy(asc(a.createdAt), asc(a.id))
    .limit(query.limit + 1);
  return timePage(
    rows.map((r) => ({ ...r, id: r.row.id })),
    query.limit,
    (r) =>
      attachmentDtoOf(
        r.row,
        r.row.uploaderId && r.uploaderName !== null
          ? { id: r.row.uploaderId, name: r.uploaderName, avatarUrl: r.uploaderAvatarUrl }
          : null,
      ),
  );
}

/** Open the stored bytes, failing before any header is sent when they are gone. */
export async function openAttachmentStream(
  ctx: AppContext,
  access: AttachmentAccess,
): Promise<Readable> {
  let stream: Readable;
  try {
    stream = await ctx.storage.get(access.row.storageKey);
    await new Promise<void>((resolve, reject) => {
      const onReadable = () => {
        stream.off('error', onError);
        resolve();
      };
      const onError = (err: Error) => {
        stream.off('readable', onReadable);
        reject(err);
      };
      stream.once('readable', onReadable);
      stream.once('error', onError);
    });
  } catch (err) {
    ctx.logger.warn({ err, attachmentId: access.row.id }, 'attachment bytes missing from storage');
    throw new NotFoundError('Attachment');
  }
  return stream;
}

/** Soft delete (uploader or org admin/owner); the bytes are removed after commit. */
export async function deleteAttachment(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  attachmentId: string,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    const access = await loadAttachment(tx, org, attachmentId, { forUpdate: true });
    authorize(org, 'delete', access.resource, 'Attachment');
    const { row } = access;
    await tx
      .update(schema.attachments)
      .set({ deletedAt: ctx.clock.now() })
      .where(and(eq(schema.attachments.id, row.id), eq(schema.attachments.organizationId, org.id)));
    const linked = access.activity;
    if (linked) {
      await recordActivity(tx, {
        organizationId: org.id,
        actor,
        entityType: linked.entityType,
        entityId: linked.entityId,
        teamId: linked.teamId,
        projectId: linked.projectId,
        action: 'attachment_removed',
        changes: { attachment: { from: row.filename, to: null } },
      });
      hooks.afterCommit(() =>
        ctx.realtime.publish([linked.room], {
          type: 'attachment.deleted',
          orgId: org.id,
          actorId: org.subject.userId,
          data: { attachmentId: row.id, target: { type: linked.entityType, id: linked.entityId } },
        }),
      );
    }
    hooks.afterCommit(async () => {
      // Best effort: the cleanup job retries soft-deleted rows whose bytes remain.
      await ctx.storage.delete(row.storageKey);
    });
  });
}
