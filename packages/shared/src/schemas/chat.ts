import { z } from 'zod';
import { CHANNEL_TYPES, LIMITS } from '../constants.js';
import {
  displayText,
  idSchema,
  isoDateTime,
  plainTextSchema,
  queryBoolean,
  userSummarySchema,
} from './common.js';

/** Channel names: lowercase words joined by hyphens, like Slack. */
export const channelNameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .transform((v) => v.replace(/\s+/g, '-'))
  .pipe(
    z
      .string()
      .regex(
        /^[\p{Ll}\p{Lo}\p{N}][\p{Ll}\p{Lo}\p{N}_-]{0,79}$/u,
        'Use lowercase letters, numbers, - and _',
      ),
  );

export const createChannelSchema = z.strictObject({
  name: channelNameSchema,
  type: z.enum(['PUBLIC', 'PRIVATE']).default('PUBLIC'),
  topic: plainTextSchema(250).optional(),
  description: plainTextSchema(1000).optional(),
  memberIds: z.array(idSchema).max(500).default([]),
});

export const updateChannelSchema = z.strictObject({
  name: channelNameSchema.optional(),
  topic: plainTextSchema(250).nullable().optional(),
  description: plainTextSchema(1000).nullable().optional(),
});

export const openDirectMessageSchema = z.strictObject({
  userIds: z.array(idSchema).min(1).max(8),
});

export const addChannelMembersSchema = z.strictObject({
  userIds: z.array(idSchema).min(1).max(100),
});

export const listChannelsQuerySchema = z.object({
  /** `browse=true` lists joinable public channels instead of the viewer's channels. */
  browse: queryBoolean.default(false),
  includeArchived: queryBoolean.default(false),
});

export const sendMessageSchema = z.strictObject({
  body: plainTextSchema(LIMITS.messageTextMax).refine((v) => v.trim().length > 0, {
    message: 'Message is empty',
  }),
  parentId: idSchema.optional(),
  /** Client-generated idempotency key: a retried send never creates a duplicate message. */
  clientMessageId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  attachmentIds: z.array(idSchema).max(10).default([]),
});

export const editMessageSchema = z.strictObject({
  body: plainTextSchema(LIMITS.messageTextMax).refine((v) => v.trim().length > 0, {
    message: 'Message is empty',
  }),
});

export const messageHistoryQuerySchema = z.object({
  /** Return messages with seq < before (older history). */
  before: z.coerce.number().int().min(1).optional(),
  /** Return messages with seq > after (catch-up after reconnect). */
  after: z.coerce.number().int().min(0).optional(),
  /** When set, returns replies in this thread instead of the channel timeline. */
  threadId: idSchema.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const markReadSchema = z.strictObject({
  seq: z.int().min(0),
});

export const messageSearchQuerySchema = z.object({
  q: z.string().trim().min(1).max(LIMITS.searchQueryMax),
  channelId: idSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export const typingSchema = z.strictObject({ channelId: idSchema });

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

export const channelSchema = z.object({
  id: z.string(),
  type: z.enum(CHANNEL_TYPES),
  name: z.string().nullable(),
  /** For DMs: the other participants (display name is derived client-side). */
  participants: z.array(userSummarySchema),
  topic: z.string().nullable(),
  description: z.string().nullable(),
  isMember: z.boolean(),
  memberCount: z.number().int(),
  lastMessageAt: isoDateTime.nullable(),
  lastSeq: z.number().int(),
  lastReadSeq: z.number().int(),
  unreadCount: z.number().int(),
  mentionCount: z.number().int(),
  archivedAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
  viewerChannelRole: z.enum(['OWNER', 'MEMBER']).nullable(),
});
export type ChannelDto = z.infer<typeof channelSchema>;

export const messageSchema = z.object({
  id: z.string(),
  channelId: z.string(),
  seq: z.number().int(),
  author: userSummarySchema.nullable(),
  body: z.string().nullable(),
  parentId: z.string().nullable(),
  replyCount: z.number().int(),
  lastReplyAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
  editedAt: isoDateTime.nullable(),
  deletedAt: isoDateTime.nullable(),
  pinnedAt: isoDateTime.nullable(),
  mentions: z.array(z.string()),
  reactions: z.array(
    z.object({ emoji: z.string(), count: z.number().int(), userIds: z.array(z.string()) }),
  ),
  attachments: z.array(
    z.object({
      id: z.string(),
      filename: z.string(),
      contentType: z.string(),
      size: z.number().int(),
    }),
  ),
  clientMessageId: z.string().nullable(),
});
export type MessageDto = z.infer<typeof messageSchema>;

export const channelNameDisplay = displayText(80);
