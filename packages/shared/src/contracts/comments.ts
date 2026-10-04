/**
 * API contracts for the comments module (request/response zod schemas + inferred types).
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 *
 * Comments attach to exactly one target (issue, document or project update). Threads are one
 * level deep: a reply references a root comment of the same target.
 */
import { z } from 'zod';
import { LIMITS } from '../domain/constants';
import { extractPlainText, richTextSchema, type RichTextNode } from '../utils/richtext';
import { isoDateTime, paginationQuery, userSummarySchema, uuidSchema } from './common';

export const COMMENT_TARGET_TYPES = ['issue', 'document', 'project_update'] as const;
export type CommentTargetType = (typeof COMMENT_TARGET_TYPES)[number];
export const commentTargetTypeSchema = z.enum(COMMENT_TARGET_TYPES);

/** Max attachments linked to one comment (mirrors linkAttachments on the server). */
export const COMMENT_ATTACHMENTS_MAX = 20;
/** Distinct reaction emojis allowed on one comment (abuse bound). */
export const COMMENT_DISTINCT_REACTIONS_MAX = 50;

/**
 * Whitespace, control, zero-width and bidi characters are rejected in reactions. The zero-width
 * joiner (U+200D) and variation selectors stay allowed: emoji sequences need them.
 */
const EMOJI_FORBIDDEN =
  /[\s\p{Cc}\u00AD\u180E\u200B\u200C\u200E\u200F\u2028\u2029\u202A-\u202E\u2060-\u206F\uFEFF]/u;

/** A reaction: an emoji (or short code such as ":ship:"), 1–32 characters, no whitespace. */
export const emojiSchema = z
  .string()
  .transform((s) => s.normalize('NFC'))
  .pipe(
    z
      .string()
      .min(1)
      .max(LIMITS.emojiMax)
      .refine(
        (s) => !EMOJI_FORBIDDEN.test(s),
        'Emoji must not contain whitespace or control characters',
      ),
  );

/** Client-generated id echoed back (REST + realtime) for optimistic UI reconciliation. */
export const clientIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/, 'Use letters, digits, "-" or "_"');

function hasEmbeddedContent(node: RichTextNode): boolean {
  if (node.type === 'image' || node.type === 'mention' || node.type === 'horizontalRule')
    return true;
  return node.content?.some(hasEmbeddedContent) ?? false;
}

/** Shared refinement: bounded plain-text length and no empty comments. */
function refineCommentBody(
  value: { body: RichTextNode; attachmentIds?: readonly string[] },
  ctx: z.RefinementCtx,
): void {
  const text = extractPlainText(value.body, LIMITS.commentTextMax + 1);
  if (text.length > LIMITS.commentTextMax) {
    ctx.addIssue({
      code: 'custom',
      path: ['body'],
      message: `Comment is too long (max ${LIMITS.commentTextMax} characters)`,
    });
  }
  const hasAttachments = (value.attachmentIds?.length ?? 0) > 0;
  if (text.trim().length === 0 && !hasAttachments && !hasEmbeddedContent(value.body)) {
    ctx.addIssue({ code: 'custom', path: ['body'], message: 'Comment must not be empty' });
  }
}

export const createCommentBody = z
  .object({
    body: richTextSchema,
    /** Root comment to reply to (same target; replies are one level deep). */
    parentId: uuidSchema.nullable().optional(),
    /** Pending uploads (POST /attachments) of the caller to attach to this comment. */
    attachmentIds: z.array(uuidSchema).max(COMMENT_ATTACHMENTS_MAX).optional(),
    clientId: clientIdSchema.optional(),
  })
  .strict()
  .superRefine(refineCommentBody);
export type CreateCommentBody = z.infer<typeof createCommentBody>;

export const updateCommentBody = z
  .object({
    body: richTextSchema,
    clientId: clientIdSchema.optional(),
  })
  .strict()
  .superRefine(refineCommentBody);
export type UpdateCommentBody = z.infer<typeof updateCommentBody>;

export const addReactionBody = z.object({ emoji: emojiSchema }).strict();
export const removeReactionQuery = z.object({ emoji: emojiSchema });

export const listCommentsQuery = paginationQuery;
export type ListCommentsQuery = z.infer<typeof listCommentsQuery>;

/** `issueId` accepts the uuid or the human identifier (e.g. "ENG-42"). */
export const issueCommentsParams = z.object({
  orgId: uuidSchema,
  issueId: z.string().min(1).max(64),
});
export const documentCommentsParams = z.object({ orgId: uuidSchema, documentId: uuidSchema });
export const projectUpdateCommentsParams = z.object({ orgId: uuidSchema, updateId: uuidSchema });
export const commentParams = z.object({ orgId: uuidSchema, commentId: uuidSchema });

// ------------------------------------------------------------------------------- responses

/** Stored rich text (already sanitized by the server). */
export const richTextDocSchema = z.object({
  type: z.literal('doc'),
  content: z.array(z.unknown()),
});

export const reactionSummarySchema = z.object({
  emoji: z.string(),
  count: z.number().int().min(1),
  reactedByMe: z.boolean(),
});
export type ReactionSummary = z.infer<typeof reactionSummarySchema>;

export const commentAttachmentSchema = z.object({
  id: z.uuid(),
  filename: z.string(),
  contentType: z.string(),
  sizeBytes: z.number().int(),
  createdAt: isoDateTime,
});
export type CommentAttachment = z.infer<typeof commentAttachmentSchema>;

export const commentTargetSchema = z.object({ type: commentTargetTypeSchema, id: z.uuid() });
export type CommentTarget = z.infer<typeof commentTargetSchema>;

export const commentSchema = z.object({
  id: z.uuid(),
  target: commentTargetSchema,
  /** Root comment id for replies, null for thread roots. */
  parentId: z.uuid().nullable(),
  /** Null when the author's account was deleted or the comment is deleted. */
  author: userSummarySchema.nullable(),
  /** Null for deleted comments (tombstones that keep their thread). */
  body: richTextDocSchema.nullable(),
  bodyText: z.string(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  editedAt: isoDateTime.nullable(),
  deletedAt: isoDateTime.nullable(),
  reactions: z.array(reactionSummarySchema),
  attachments: z.array(commentAttachmentSchema),
  /** Echo of the request's clientId (create / update responses and realtime events only). */
  clientId: z.string().optional(),
});
export type Comment = z.infer<typeof commentSchema>;

export const commentThreadSchema = commentSchema.extend({
  /** Live replies, oldest first. */
  replies: z.array(commentSchema),
  replyCount: z.number().int().min(0),
});
export type CommentThread = z.infer<typeof commentThreadSchema>;

export const commentReactionsSchema = z.object({
  commentId: z.uuid(),
  reactions: z.array(reactionSummarySchema),
});
export type CommentReactions = z.infer<typeof commentReactionsSchema>;

/** Realtime payloads published to the target's room (issue:/doc:/project:). */
export interface CommentRealtimeEvents {
  'comment.created': { target: CommentTarget; comment: Comment; clientId?: string };
  'comment.updated': { target: CommentTarget; comment: Comment; clientId?: string };
  'comment.deleted': { target: CommentTarget; commentId: string; parentId: string | null };
  'comment.reaction_added': {
    target: CommentTarget;
    commentId: string;
    emoji: string;
    userId: string;
  };
  'comment.reaction_removed': {
    target: CommentTarget;
    commentId: string;
    emoji: string;
    userId: string;
  };
}
