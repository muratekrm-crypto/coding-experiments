/**
 * API contracts for the attachments module (request/response zod schemas + inferred types).
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 *
 * Upload: POST /orgs/:orgId/attachments as multipart/form-data with the file in the "file"
 * field. An optional target (issue or document) is given in the query string (or as form
 * fields placed before the file part); without a target the upload stays `pending` until it is
 * linked to content (comment, message, issue, document) by its id, and is purged after 24h.
 */
import { z } from 'zod';
import { isoDateTime, paginationQuery, userSummarySchema, uuidSchema } from './common';

/** File extensions accepted for upload (also usable as an `accept` attribute). */
export const ATTACHMENT_EXTENSIONS = [
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'pdf',
  'txt',
  'md',
  'markdown',
  'csv',
  'json',
  'zip',
  'docx',
  'xlsx',
  'pptx',
  'mp4',
  'mov',
] as const;

/** Content types the server may store (always derived from the sniffed bytes). */
export const ATTACHMENT_CONTENT_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
  'application/zip',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'video/mp4',
  'video/quicktime',
] as const;

/** Types a browser may render inline (`?disposition=inline`); everything else downloads. */
export const ATTACHMENT_INLINE_CONTENT_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'application/pdf',
] as const;

export const ATTACHMENT_TARGET_TYPES = ['issue', 'comment', 'message', 'document'] as const;
export type AttachmentTargetType = (typeof ATTACHMENT_TARGET_TYPES)[number];

/** Targets that can be linked directly at upload time. */
export const UPLOAD_TARGET_TYPES = ['issue', 'document'] as const;

export const uploadTargetSchema = z
  .object({
    targetType: z.enum(UPLOAD_TARGET_TYPES).optional(),
    targetId: uuidSchema.optional(),
  })
  .refine(
    (v) => (v.targetType === undefined) === (v.targetId === undefined),
    'targetType and targetId must be given together',
  );
export const uploadAttachmentQuery = uploadTargetSchema;
export type UploadTarget = z.infer<typeof uploadTargetSchema>;

/**
 * Multipart form (documentation only: the server streams the parts itself, and "file" is
 * required). Field order matters for streaming: target fields must precede the "file" part.
 * Non-multipart requests are answered with 415.
 */
export const uploadAttachmentForm = z
  .object({
    targetType: z.enum(UPLOAD_TARGET_TYPES),
    targetId: uuidSchema,
    file: z.string().meta({ format: 'binary', description: 'The file (required)' }),
  })
  .partial()
  .optional();

export const attachmentParams = z.object({ orgId: uuidSchema, attachmentId: uuidSchema });

/** `issueId` accepts the uuid or the human identifier (e.g. "ENG-42"). */
export const issueAttachmentsParams = z.object({
  orgId: uuidSchema,
  issueId: z.string().trim().min(1).max(64),
});
/** Files linked directly to an issue (upload target), oldest first. */
export const listIssueAttachmentsQuery = paginationQuery;

export const downloadAttachmentQuery = z.object({
  /** `inline` is honoured only for ATTACHMENT_INLINE_CONTENT_TYPES. */
  disposition: z.enum(['attachment', 'inline']).default('attachment'),
});

export const attachmentSchema = z.object({
  id: z.uuid(),
  filename: z.string(),
  contentType: z.string(),
  sizeBytes: z.number().int().min(1),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  status: z.enum(['pending', 'linked']),
  target: z.object({ type: z.enum(ATTACHMENT_TARGET_TYPES), id: z.uuid() }).nullable(),
  uploader: userSummarySchema.nullable(),
  createdAt: isoDateTime,
  /** Relative API path of the bytes (cookie / bearer authenticated). */
  downloadUrl: z.string(),
});
export type Attachment = z.infer<typeof attachmentSchema>;
