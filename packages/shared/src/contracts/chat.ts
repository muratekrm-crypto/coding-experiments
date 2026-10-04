/**
 * API contracts for the chat module (request/response zod schemas + inferred types).
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 *
 * Message history is paginated by the per-channel message sequence number (`seq`), which is
 * itself a unique, monotonic keyset: `before` / `after` / `around` take a seq and pages carry
 * `nextCursor` as a seq string. Other lists use opaque `encodeCursor` cursors.
 */
import { z } from 'zod';
import { CHANNEL_TYPES, LIMITS, ORG_ROLES } from '../domain/constants';
import {
  isoDateTime,
  lineText,
  multilineText,
  pageInfoSchema,
  queryBoolean,
  csv,
  userSummarySchema,
  uuidSchema,
} from './common';

// ------------------------------------------------------------------------------- constants

/** Max participants of a group DM (including the caller). 1:1 DMs have exactly 2. */
export const DM_MAX_PARTICIPANTS = 9;
/** Unread / mention counters are capped (counting cost); clients render the cap as "99+". */
export const UNREAD_COUNT_CAP = 100;
/** Max distinct mentions in one message. */
export const MESSAGE_MENTIONS_MAX = 50;
/** Max attachments linked to one message. */
export const MESSAGE_ATTACHMENTS_MAX = 20;
/** Max pinned messages per channel. */
export const CHANNEL_PINS_MAX = 100;
/** Max distinct reaction emojis per message. */
export const MESSAGE_REACTION_EMOJIS_MAX = 50;

const MENTION_TOKEN_RE =
  /<@([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})>/g;

/**
 * User ids mentioned in a plain-text message body via `<@uuid>` tokens — lower-cased,
 * deduplicated, in order of first appearance.
 */
export function parseMentionTokens(body: string): string[] {
  const seen = new Set<string>();
  for (const m of body.matchAll(MENTION_TOKEN_RE)) seen.add(m[1]!.toLowerCase());
  return [...seen];
}

/** Render a mention token for a user id (client composer helper). */
export const mentionToken = (userId: string): string => `<@${userId.toLowerCase()}>`;

// ------------------------------------------------------------------------------ primitives

export const channelTypeSchema = z.enum(CHANNEL_TYPES);
export const channelRoleSchema = z.enum(['admin', 'member']);

/** Channel names: lowercase, slug-ish (a-z, 0-9, "-", "_"), 1..80 characters. */
export const channelNameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(
    z
      .string()
      .min(1)
      .max(80)
      .regex(
        /^[a-z0-9][a-z0-9_-]*$/,
        'Use lowercase letters, digits, dashes and underscores (must start with a letter or digit)',
      ),
  );

export const channelTopicSchema = lineText(250, 0);
export const channelDescriptionSchema = multilineText(1000, 0);

/** Message body: plain text with `<@uuid>` mention tokens. */
export const messageBodySchema = multilineText(LIMITS.messageMax);

/** A reaction: a unicode emoji sequence or a shortcode name such as "thumbsup" / "+1". */
export const emojiSchema = z
  .string()
  .trim()
  .min(1)
  .max(LIMITS.emojiMax)
  .regex(
    /^(?:[a-z0-9_+-]+|(?:\p{Extended_Pictographic}|\p{Emoji_Component}|\p{Emoji_Modifier}|‍|️)+)$/u,
    'Expected an emoji or an emoji shortcode',
  );

const seqParam = z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const pageLimit = (def: number) =>
  z.coerce.number().int().min(1).max(LIMITS.pageSizeMax).default(def);

// ------------------------------------------------------------------------------ path params

export const channelParams = z.object({ orgId: uuidSchema, channelId: uuidSchema });
export const messageParams = channelParams.extend({ messageId: uuidSchema });
export const channelMemberParams = channelParams.extend({ userId: uuidSchema });
export const reactionParams = messageParams.extend({ emoji: emojiSchema });

// ------------------------------------------------------------------------------ requests

export const listChannelsQuery = z.object({
  /** Include archived channels (default false). */
  includeArchived: queryBoolean.optional(),
  /** Restrict to these channel types, e.g. ?types=dm,group_dm */
  types: csv(channelTypeSchema, 4).optional(),
  cursor: z.string().max(512).optional(),
  limit: pageLimit(LIMITS.pageSizeMax),
});

export const browseChannelsQuery = z.object({
  q: z.string().trim().max(80).optional(),
  includeArchived: queryBoolean.optional(),
  cursor: z.string().max(512).optional(),
  limit: pageLimit(LIMITS.pageSizeDefault),
});

export const createChannelBody = z
  .object({
    type: z.enum(['public', 'private']).default('public'),
    name: channelNameSchema,
    topic: channelTopicSchema.nullable().optional(),
    description: channelDescriptionSchema.nullable().optional(),
    teamId: uuidSchema.nullable().optional(),
    /** Initial members besides the creator (who becomes channel admin). */
    memberIds: z.array(uuidSchema).max(LIMITS.bulkMax).default([]),
  })
  .strict();

export const openDirectBody = z
  .object({
    /** The other participants (the caller is implied). 1 → DM, 2..8 → group DM. */
    userIds: z
      .array(uuidSchema)
      .min(1)
      .max(DM_MAX_PARTICIPANTS - 1),
  })
  .strict();

export const updateChannelBody = z
  .object({
    /** Required for public/private channels; group DMs may clear their name with null. */
    name: channelNameSchema.nullable().optional(),
    topic: channelTopicSchema.nullable().optional(),
    description: channelDescriptionSchema.nullable().optional(),
  })
  .strict()
  .refine((b) => Object.values(b).some((v) => v !== undefined), 'Nothing to update');

export const addChannelMembersBody = z
  .object({ userIds: z.array(uuidSchema).min(1).max(LIMITS.bulkMax) })
  .strict();

export const setChannelMemberRoleBody = z.object({ role: channelRoleSchema }).strict();

export const muteChannelBody = z.object({ muted: z.boolean() }).strict();

export const listChannelMembersQuery = z.object({
  cursor: z.string().max(512).optional(),
  limit: pageLimit(LIMITS.pageSizeDefault),
});

export const listMessagesQuery = z
  .object({
    /** Messages with seq < before (older history). */
    before: seqParam.optional(),
    /** Messages with seq > after (catch-up after reconnect). */
    after: seqParam.optional(),
    /** A window centred on this seq (jump to message); the message itself is included. */
    around: seqParam.optional(),
    limit: pageLimit(LIMITS.pageSizeDefault),
  })
  .refine(
    (q) => [q.before, q.after, q.around].filter((v) => v !== undefined).length <= 1,
    'Use at most one of before, after and around',
  );

export const listRepliesQuery = z.object({
  /** Replies with seq > after. */
  after: seqParam.optional(),
  limit: pageLimit(LIMITS.pageSizeDefault),
});

export const postMessageBody = z
  .object({
    body: messageBodySchema,
    /** Post as a reply in the thread of this root message (same channel). */
    threadRootId: uuidSchema.nullable().optional(),
    /** Pending uploads (POST …/attachments) to link to the message. */
    attachmentIds: z.array(uuidSchema).max(MESSAGE_ATTACHMENTS_MAX).default([]),
  })
  .strict();

export const editMessageBody = z.object({ body: messageBodySchema }).strict();

export const addReactionBody = z.object({ emoji: emojiSchema }).strict();

export const markReadBody = z
  .object({
    /** Highest seq read; omitted = everything up to the channel's latest message. */
    seq: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
  })
  .strict();

export const searchMessagesQuery = z.object({
  q: z.string().trim().min(1).max(LIMITS.searchQueryMax),
  cursor: z.string().max(512).optional(),
  limit: pageLimit(20),
});

// ------------------------------------------------------------------------------ responses

export const channelMembershipSchema = z.object({
  role: channelRoleSchema,
  lastReadSeq: z.number().int(),
  lastReadAt: isoDateTime.nullable(),
  muted: z.boolean(),
  joinedAt: isoDateTime,
});
export type ChannelMembership = z.infer<typeof channelMembershipSchema>;

export const channelSchema = z.object({
  id: z.uuid(),
  type: channelTypeSchema,
  /** Null for 1:1 DMs and unnamed group DMs. */
  name: z.string().nullable(),
  topic: z.string().nullable(),
  description: z.string().nullable(),
  teamId: z.uuid().nullable(),
  createdById: z.uuid().nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
  archivedAt: isoDateTime.nullable(),
  /** Highest message seq allocated in the channel (root messages and thread replies). */
  lastMessageSeq: z.number().int(),
  /** Time of the last root message. */
  lastMessageAt: isoDateTime.nullable(),
  memberCount: z.number().int(),
  /** DM / group DM participants (including the caller); null for public/private channels. */
  participants: z.array(userSummarySchema).nullable(),
  /** The caller's membership; null when not a member (e.g. reading a public channel). */
  membership: channelMembershipSchema.nullable(),
  /**
   * Unread root messages by others after the caller's read marker (thread replies excluded),
   * capped at UNREAD_COUNT_CAP. Always 0 for non-members.
   */
  unreadCount: z.number().int().min(0).max(UNREAD_COUNT_CAP),
  /** Unread root messages mentioning the caller (same rules and cap as unreadCount). */
  mentionCount: z.number().int().min(0).max(UNREAD_COUNT_CAP),
});
export type Channel = z.infer<typeof channelSchema>;

export const channelMemberSchema = z.object({
  userId: z.uuid(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
  role: channelRoleSchema,
  /** Null when the user is no longer an organization member (DM history is kept). */
  orgRole: z.enum(ORG_ROLES).nullable(),
  joinedAt: isoDateTime,
});
export type ChannelMember = z.infer<typeof channelMemberSchema>;

export const reactionSummarySchema = z.object({
  emoji: z.string(),
  count: z.number().int(),
  /** First reactors (at most 20), in reaction order. */
  userIds: z.array(z.uuid()),
  /** Whether the caller reacted with this emoji. */
  reacted: z.boolean(),
});
export type ReactionSummary = z.infer<typeof reactionSummarySchema>;

export const messageAttachmentSchema = z.object({
  id: z.uuid(),
  filename: z.string(),
  contentType: z.string(),
  sizeBytes: z.number().int(),
});

export const messageSchema = z.object({
  id: z.uuid(),
  channelId: z.uuid(),
  seq: z.number().int(),
  authorId: z.uuid().nullable(),
  author: userSummarySchema.nullable(),
  /** Null for deleted messages (tombstones keep their place in history and threads). */
  body: z.string().nullable(),
  mentionedUserIds: z.array(z.uuid()),
  threadRootId: z.uuid().nullable(),
  /** Live (non-deleted) replies; root messages only. */
  replyCount: z.number().int(),
  lastReplyAt: isoDateTime.nullable(),
  editedAt: isoDateTime.nullable(),
  deletedAt: isoDateTime.nullable(),
  pinnedAt: isoDateTime.nullable(),
  pinnedById: z.uuid().nullable(),
  createdAt: isoDateTime,
  reactions: z.array(reactionSummarySchema),
  attachments: z.array(messageAttachmentSchema),
});
export type Message = z.infer<typeof messageSchema>;

/** Message history page. Items are always in ascending seq order. */
export const messagePageSchema = z.object({
  data: z.array(messageSchema),
  pageInfo: pageInfoSchema.extend({
    /** Older messages exist before the first item. */
    hasOlder: z.boolean(),
    /** Newer messages exist after the last item. */
    hasNewer: z.boolean(),
  }),
});
export type MessagePage = z.infer<typeof messagePageSchema>;

export const readStateSchema = z.object({
  channelId: z.uuid(),
  lastReadSeq: z.number().int(),
  lastReadAt: isoDateTime.nullable(),
  unreadCount: z.number().int().min(0).max(UNREAD_COUNT_CAP),
  mentionCount: z.number().int().min(0).max(UNREAD_COUNT_CAP),
});
export type ReadState = z.infer<typeof readStateSchema>;

export const markAllReadResponse = z.object({
  data: z.object({ channelIds: z.array(z.uuid()) }),
});

/** DM open: `created` tells whether a new conversation was started. */
export const openDirectResponse = z.object({ data: channelSchema, created: z.boolean() });

/** Realtime event types published by the chat module. */
export const CHAT_REALTIME_EVENTS = [
  'message.created',
  'message.updated',
  'message.deleted',
  'message.reaction_added',
  'message.reaction_removed',
  'message.pinned',
  'message.unpinned',
  'channel.created',
  'channel.updated',
  'channel.archived',
  'channel.unarchived',
  'channel.member_joined',
  'channel.member_left',
  'channel.member_added',
  'channel.member_removed',
  'channel.member_updated',
  'channel.read',
] as const;
export type ChatRealtimeEvent = (typeof CHAT_REALTIME_EVENTS)[number];
