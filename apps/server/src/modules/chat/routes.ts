import { z } from 'zod';
import { chatContract as chat, dataOf, orgParams, pageOf } from '@nexus/shared/contracts';
import { defineRoute, type AnyRoute } from '../../http/route';
import { RATE_LIMITS } from '../../lib/rate-limit';
import * as channels from './channels';
import * as messages from './messages';

const CHANNELS = ['Chat · Channels'];
const MESSAGES = ['Chat · Messages'];
const BASE = '/api/v1/orgs/:orgId/channels';
const CHANNEL = `${BASE}/:channelId`;
const MESSAGE = `${CHANNEL}/messages/:messageId`;

const channelResponse = dataOf(chat.channelSchema);
const messageResponse = dataOf(chat.messageSchema);
const reactionsResponse = z.object({ data: z.array(chat.reactionSummarySchema) });

export const chatRoutes: AnyRoute[] = [
  // ------------------------------------------------------------------------------ channels
  defineRoute({
    method: 'GET',
    url: BASE,
    tags: CHANNELS,
    summary: 'List my channels and conversations with unread / mention counts',
    description:
      'Most recently active first. Counters cover root messages by others after the read marker (thread replies excluded) and are capped at 100.',
    auth: 'required',
    org: true,
    params: orgParams,
    query: chat.listChannelsQuery,
    response: { 200: pageOf(chat.channelSchema) },
    handler: async ({ ctx, org, query }) => channels.listMyChannels(ctx, org, query),
  }),

  defineRoute({
    method: 'GET',
    url: `${BASE}/browse`,
    tags: CHANNELS,
    summary: 'Browse public channels I have not joined (not available to guests)',
    auth: 'required',
    org: true,
    params: orgParams,
    query: chat.browseChannelsQuery,
    response: { 200: pageOf(chat.channelSchema) },
    handler: async ({ ctx, org, query }) => channels.browseChannels(ctx, org, query),
  }),

  defineRoute({
    method: 'POST',
    url: BASE,
    tags: CHANNELS,
    summary: 'Create a public or private channel (the creator becomes channel admin)',
    auth: 'required',
    org: true,
    params: orgParams,
    body: chat.createChannelBody,
    response: { 201: channelResponse },
    handler: async ({ ctx, org, body, reply }) => {
      const data = await channels.createChannel(ctx, org, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'POST',
    url: `${BASE}/direct`,
    tags: CHANNELS,
    summary: 'Open a DM (1 other person) or group DM (2–8 others); returns the existing one if any',
    description: '201 when a new conversation was created, 200 when it already existed.',
    auth: 'required',
    org: true,
    params: orgParams,
    body: chat.openDirectBody,
    response: { 200: chat.openDirectResponse, 201: chat.openDirectResponse },
    handler: async ({ ctx, org, body, reply }) => {
      const { channel, created } = await channels.openDirect(ctx, org, body.userIds);
      reply.code(created ? 201 : 200);
      return { data: channel, created };
    },
  }),

  defineRoute({
    method: 'POST',
    url: `${BASE}/read-all`,
    tags: CHANNELS,
    summary: 'Mark every channel I belong to as read',
    auth: 'required',
    org: true,
    params: orgParams,
    response: { 200: chat.markAllReadResponse },
    handler: async ({ ctx, org }) => ({
      data: { channelIds: await channels.markAllRead(ctx, org) },
    }),
  }),

  defineRoute({
    method: 'GET',
    url: CHANNEL,
    tags: CHANNELS,
    summary: 'Get a channel',
    auth: 'required',
    org: true,
    params: chat.channelParams,
    response: { 200: channelResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await channels.getChannel(ctx, org, params.channelId),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: CHANNEL,
    tags: CHANNELS,
    summary: 'Rename / change topic or description',
    auth: 'required',
    org: true,
    params: chat.channelParams,
    body: chat.updateChannelBody,
    response: { 200: channelResponse },
    handler: async ({ ctx, org, params, body }) => ({
      data: await channels.updateChannel(ctx, org, params.channelId, body),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${CHANNEL}/archive`,
    tags: CHANNELS,
    summary: 'Archive a channel (it becomes read-only)',
    auth: 'required',
    org: true,
    params: chat.channelParams,
    response: { 200: channelResponse },
    handler: async ({ ctx, org, actor, params, meta }) => ({
      data: await channels.setArchived(ctx, org, actor, params.channelId, true, meta),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${CHANNEL}/unarchive`,
    tags: CHANNELS,
    summary: 'Unarchive a channel',
    auth: 'required',
    org: true,
    params: chat.channelParams,
    response: { 200: channelResponse },
    handler: async ({ ctx, org, actor, params, meta }) => ({
      data: await channels.setArchived(ctx, org, actor, params.channelId, false, meta),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${CHANNEL}/join`,
    tags: CHANNELS,
    summary: 'Join a public channel',
    auth: 'required',
    org: true,
    params: chat.channelParams,
    response: { 200: channelResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await channels.joinChannel(ctx, org, params.channelId),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${CHANNEL}/leave`,
    tags: CHANNELS,
    summary: 'Leave a channel',
    auth: 'required',
    org: true,
    params: chat.channelParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, params, reply }) => {
      await channels.leaveChannel(ctx, org, params.channelId);
      reply.code(204);
    },
  }),

  defineRoute({
    method: 'PUT',
    url: `${CHANNEL}/mute`,
    tags: CHANNELS,
    summary: 'Mute or unmute a channel for myself',
    auth: 'required',
    org: true,
    params: chat.channelParams,
    body: chat.muteChannelBody,
    response: { 200: channelResponse },
    handler: async ({ ctx, org, params, body }) => ({
      data: await channels.setMuted(ctx, org, params.channelId, body.muted),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${CHANNEL}/read`,
    tags: CHANNELS,
    summary: 'Advance my read marker (monotonic; defaults to the latest message)',
    auth: 'required',
    org: true,
    params: chat.channelParams,
    body: chat.markReadBody,
    response: { 200: dataOf(chat.readStateSchema) },
    handler: async ({ ctx, org, params, body }) => ({
      data: await channels.markRead(ctx, org, params.channelId, body.seq),
    }),
  }),

  // ------------------------------------------------------------------------------- members
  defineRoute({
    method: 'GET',
    url: `${CHANNEL}/members`,
    tags: CHANNELS,
    summary: 'List channel members',
    auth: 'required',
    org: true,
    params: chat.channelParams,
    query: chat.listChannelMembersQuery,
    response: { 200: pageOf(chat.channelMemberSchema) },
    handler: async ({ ctx, org, params, query }) =>
      channels.listChannelMembers(ctx, org, params.channelId, query),
  }),

  defineRoute({
    method: 'POST',
    url: `${CHANNEL}/members`,
    tags: CHANNELS,
    summary: 'Add members (private channels: channel admins / org admins)',
    auth: 'required',
    org: true,
    params: chat.channelParams,
    body: chat.addChannelMembersBody,
    response: { 200: z.object({ data: z.array(chat.channelMemberSchema) }) },
    handler: async ({ ctx, org, actor, params, body, meta }) => ({
      data: await channels.addChannelMembers(ctx, org, actor, params.channelId, body.userIds, meta),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: `${CHANNEL}/members/:userId`,
    tags: CHANNELS,
    summary: "Change a member's channel role",
    auth: 'required',
    org: true,
    params: chat.channelMemberParams,
    body: chat.setChannelMemberRoleBody,
    response: { 200: dataOf(chat.channelMemberSchema) },
    handler: async ({ ctx, org, actor, params, body, meta }) => ({
      data: await channels.setChannelMemberRole(
        ctx,
        org,
        actor,
        params.channelId,
        params.userId,
        body.role,
        meta,
      ),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: `${CHANNEL}/members/:userId`,
    tags: CHANNELS,
    summary: 'Remove a member (or leave, when userId is yourself)',
    auth: 'required',
    org: true,
    params: chat.channelMemberParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, meta, reply }) => {
      await channels.removeChannelMember(ctx, org, actor, params.channelId, params.userId, meta);
      reply.code(204);
    },
  }),

  // ------------------------------------------------------------------------------ messages
  defineRoute({
    method: 'GET',
    url: `${CHANNEL}/messages`,
    tags: MESSAGES,
    summary: 'Channel history (root messages, ascending seq) with before/after/around windows',
    description:
      'Deleted messages are returned as tombstones (body null). `nextCursor` is a seq to pass as `before` (or `after` when paging forward).',
    auth: 'required',
    org: true,
    params: chat.channelParams,
    query: chat.listMessagesQuery,
    response: { 200: chat.messagePageSchema },
    handler: async ({ ctx, org, params, query }) =>
      messages.listMessages(ctx, org, params.channelId, query),
  }),

  defineRoute({
    method: 'GET',
    url: `${CHANNEL}/messages/search`,
    tags: MESSAGES,
    summary: 'Search messages in a channel (prefix match, newest first)',
    auth: 'required',
    org: true,
    params: chat.channelParams,
    query: chat.searchMessagesQuery,
    rateLimit: [{ rule: RATE_LIMITS.search, by: 'principal' }],
    response: { 200: pageOf(chat.messageSchema) },
    handler: async ({ ctx, org, params, query }) =>
      messages.searchMessages(ctx, org, params.channelId, query),
  }),

  defineRoute({
    method: 'POST',
    url: `${CHANNEL}/messages`,
    tags: MESSAGES,
    summary: 'Post a message or a thread reply',
    description: 'Mention people with `<@userId>` tokens in the body.',
    auth: 'required',
    org: true,
    params: chat.channelParams,
    body: chat.postMessageBody,
    rateLimit: [{ rule: RATE_LIMITS.messagePost, by: 'principal' }],
    response: { 201: messageResponse },
    handler: async ({ ctx, org, actor, params, body, reply }) => {
      const data = await messages.postMessage(ctx, org, actor, params.channelId, body);
      reply.code(201);
      return { data };
    },
  }),

  defineRoute({
    method: 'GET',
    url: MESSAGE,
    tags: MESSAGES,
    summary: 'Get a message',
    auth: 'required',
    org: true,
    params: chat.messageParams,
    response: { 200: messageResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await messages.getMessage(ctx, org, params.channelId, params.messageId),
    }),
  }),

  defineRoute({
    method: 'PATCH',
    url: MESSAGE,
    tags: MESSAGES,
    summary: 'Edit my message',
    auth: 'required',
    org: true,
    params: chat.messageParams,
    body: chat.editMessageBody,
    response: { 200: messageResponse },
    handler: async ({ ctx, org, actor, params, body }) => ({
      data: await messages.editMessage(
        ctx,
        org,
        actor,
        params.channelId,
        params.messageId,
        body.body,
      ),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: MESSAGE,
    tags: MESSAGES,
    summary: 'Delete a message (author, channel admin or org admin); leaves a tombstone',
    auth: 'required',
    org: true,
    params: chat.messageParams,
    response: { 204: z.null() },
    handler: async ({ ctx, org, actor, params, meta, reply }) => {
      await messages.deleteMessage(ctx, org, actor, params.channelId, params.messageId, meta);
      reply.code(204);
    },
  }),

  defineRoute({
    method: 'GET',
    url: `${MESSAGE}/replies`,
    tags: MESSAGES,
    summary: 'Thread replies (ascending seq; page forward with `after`)',
    auth: 'required',
    org: true,
    params: chat.messageParams,
    query: chat.listRepliesQuery,
    response: { 200: pageOf(chat.messageSchema) },
    handler: async ({ ctx, org, params, query }) =>
      messages.listReplies(ctx, org, params.channelId, params.messageId, query),
  }),

  defineRoute({
    method: 'POST',
    url: `${MESSAGE}/reactions`,
    tags: MESSAGES,
    summary: 'Add my reaction (idempotent)',
    auth: 'required',
    org: true,
    params: chat.messageParams,
    body: chat.addReactionBody,
    response: { 200: reactionsResponse },
    handler: async ({ ctx, org, params, body }) => ({
      data: await messages.addReaction(ctx, org, params.channelId, params.messageId, body.emoji),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: `${MESSAGE}/reactions/:emoji`,
    tags: MESSAGES,
    summary: 'Remove my reaction (idempotent; URL-encode the emoji)',
    auth: 'required',
    org: true,
    params: chat.reactionParams,
    response: { 200: reactionsResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await messages.removeReaction(
        ctx,
        org,
        params.channelId,
        params.messageId,
        params.emoji,
      ),
    }),
  }),

  defineRoute({
    method: 'POST',
    url: `${MESSAGE}/pin`,
    tags: MESSAGES,
    summary: 'Pin a message (idempotent)',
    auth: 'required',
    org: true,
    params: chat.messageParams,
    response: { 200: messageResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await messages.setPinned(ctx, org, params.channelId, params.messageId, true),
    }),
  }),

  defineRoute({
    method: 'DELETE',
    url: `${MESSAGE}/pin`,
    tags: MESSAGES,
    summary: 'Unpin a message (idempotent)',
    auth: 'required',
    org: true,
    params: chat.messageParams,
    response: { 200: messageResponse },
    handler: async ({ ctx, org, params }) => ({
      data: await messages.setPinned(ctx, org, params.channelId, params.messageId, false),
    }),
  }),

  defineRoute({
    method: 'GET',
    url: `${CHANNEL}/pins`,
    tags: MESSAGES,
    summary: 'Pinned messages of a channel (most recently pinned first)',
    auth: 'required',
    org: true,
    params: chat.channelParams,
    response: { 200: z.object({ data: z.array(chat.messageSchema) }) },
    handler: async ({ ctx, org, params }) => ({
      data: await messages.listPins(ctx, org, params.channelId),
    }),
  }),
];
