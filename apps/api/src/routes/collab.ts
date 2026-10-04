import { NotFoundError, ValidationError, services, type CoreDeps } from '@nexus/core';
import {
  addChannelMembersSchema,
  attachmentSchema,
  attachmentUploadQuerySchema,
  channelSchema,
  createChannelSchema,
  editMessageSchema,
  listChannelsQuerySchema,
  listNotificationsQuerySchema,
  markReadSchema,
  messageHistoryQuerySchema,
  messageSchema,
  messageSearchQuerySchema,
  notificationSchema,
  notificationSettingsSchema,
  openDirectMessageSchema,
  pageInfoSchema,
  reactionSchema,
  searchQuerySchema,
  searchResultSchema,
  sendMessageSchema,
  updateChannelSchema,
} from '@nexus/shared/schemas';
import { z } from 'zod';
import { orgAnd, orgParam, route, type AnyRoute } from '../http/route.js';

const P = '/api/v1/orgs/:org';
const channelParams = orgAnd({ channelId: z.uuid() });
const messageParams = orgAnd({ messageId: z.uuid() });

export function chatRoutes(deps: CoreDeps): AnyRoute[] {
  return [
    route({
      method: 'GET',
      path: `${P}/channels`,
      operationId: 'listChannels',
      summary: 'The viewer channels and DMs (or joinable public channels with browse=true)',
      tags: ['Chat'],
      auth: 'org',
      params: orgParam,
      query: listChannelsQuerySchema,
      response: z.array(channelSchema),
      handler: async ({ org, query }) => services.chat.listChannels(deps, org, query),
    }),
    route({
      method: 'GET',
      path: `${P}/channels/unread`,
      operationId: 'getChatUnreadSummary',
      summary: 'Unread channel and mention counts (sidebar badge)',
      tags: ['Chat'],
      auth: 'org',
      params: orgParam,
      response: z.object({ unreadChannels: z.number().int(), mentions: z.number().int() }),
      handler: async ({ org }) => services.chat.chatUnreadSummary(deps, org),
    }),
    route({
      method: 'POST',
      path: `${P}/channels`,
      operationId: 'createChannel',
      summary: 'Create a public or private channel',
      tags: ['Chat'],
      auth: 'org',
      params: orgParam,
      body: createChannelSchema,
      response: channelSchema,
      status: 201,
      handler: async ({ org, body }) => services.chat.createChannel(deps, org, body),
    }),
    route({
      method: 'POST',
      path: `${P}/direct-messages`,
      operationId: 'openDirectMessage',
      summary: 'Open (or return) the DM / group DM with these people',
      tags: ['Chat'],
      auth: 'org',
      params: orgParam,
      body: openDirectMessageSchema,
      response: channelSchema,
      handler: async ({ org, body }) => services.chat.openDirectMessage(deps, org, body),
    }),
    route({
      method: 'GET',
      path: `${P}/channels/:channelId`,
      operationId: 'getChannel',
      summary: 'Channel details with unread counts',
      tags: ['Chat'],
      auth: 'org',
      params: channelParams,
      response: channelSchema,
      handler: async ({ org, params }) => services.chat.getChannel(deps, org, params.channelId),
    }),
    route({
      method: 'PATCH',
      path: `${P}/channels/:channelId`,
      operationId: 'updateChannel',
      summary: 'Rename or change topic/description',
      tags: ['Chat'],
      auth: 'org',
      params: channelParams,
      body: updateChannelSchema,
      response: channelSchema,
      handler: async ({ org, params, body }) =>
        services.chat.updateChannel(deps, org, params.channelId, body),
    }),
    route({
      method: 'POST',
      path: `${P}/channels/:channelId/archive`,
      operationId: 'archiveChannel',
      summary: 'Archive or unarchive a channel (owners, admins)',
      tags: ['Chat'],
      auth: 'org',
      params: channelParams,
      body: z.strictObject({ archived: z.boolean() }),
      response: channelSchema,
      handler: async ({ org, params, body }) =>
        services.chat.setChannelArchived(deps, org, params.channelId, body.archived),
    }),
    route({
      method: 'DELETE',
      path: `${P}/channels/:channelId`,
      operationId: 'deleteChannel',
      summary: 'Delete a channel and its history (owners, admins)',
      tags: ['Chat'],
      auth: 'org',
      apiKeys: false,
      params: channelParams,
      handler: async ({ org, params }) => services.chat.deleteChannel(deps, org, params.channelId),
    }),
    route({
      method: 'POST',
      path: `${P}/channels/:channelId/join`,
      operationId: 'joinChannel',
      summary: 'Join a public channel',
      tags: ['Chat'],
      auth: 'org',
      params: channelParams,
      response: channelSchema,
      handler: async ({ org, params }) => services.chat.joinChannel(deps, org, params.channelId),
    }),
    route({
      method: 'POST',
      path: `${P}/channels/:channelId/leave`,
      operationId: 'leaveChannel',
      summary: 'Leave a channel',
      tags: ['Chat'],
      auth: 'org',
      params: channelParams,
      handler: async ({ org, params }) =>
        services.chat.removeChannelMember(deps, org, params.channelId, org.principal.userId),
    }),
    route({
      method: 'POST',
      path: `${P}/channels/:channelId/members`,
      operationId: 'addChannelMembers',
      summary: 'Add people to a channel',
      tags: ['Chat'],
      auth: 'org',
      params: channelParams,
      body: addChannelMembersSchema,
      response: channelSchema,
      handler: async ({ org, params, body }) =>
        services.chat.addChannelMembers(deps, org, params.channelId, body.userIds),
    }),
    route({
      method: 'DELETE',
      path: `${P}/channels/:channelId/members/:userId`,
      operationId: 'removeChannelMember',
      summary: 'Remove someone from a channel (owners, admins)',
      tags: ['Chat'],
      auth: 'org',
      params: orgAnd({ channelId: z.uuid(), userId: z.uuid() }),
      handler: async ({ org, params }) =>
        services.chat.removeChannelMember(deps, org, params.channelId, params.userId),
    }),
    route({
      method: 'PUT',
      path: `${P}/channels/:channelId/notifications`,
      operationId: 'setChannelNotificationLevel',
      summary: 'Notification level for this channel',
      tags: ['Chat'],
      auth: 'org',
      params: channelParams,
      body: z.strictObject({ level: z.enum(['ALL', 'MENTIONS', 'NONE']) }),
      handler: async ({ org, params, body }) =>
        services.chat.setChannelNotificationLevel(deps, org, params.channelId, body.level),
    }),
    route({
      method: 'POST',
      path: `${P}/channels/:channelId/read`,
      operationId: 'markChannelRead',
      summary: 'Advance the read marker (monotonic)',
      tags: ['Chat'],
      auth: 'org',
      params: channelParams,
      body: markReadSchema,
      response: z.object({ lastReadSeq: z.number().int() }),
      handler: async ({ org, params, body }) =>
        services.chat.markChannelRead(deps, org, params.channelId, body.seq),
    }),
    route({
      method: 'GET',
      path: `${P}/channels/:channelId/messages`,
      operationId: 'listMessages',
      summary:
        'Message history (latest first window; before/after for paging and catch-up; threadId for replies)',
      tags: ['Chat'],
      auth: 'org',
      params: channelParams,
      query: messageHistoryQuerySchema,
      response: z.object({
        data: z.array(messageSchema),
        hasMore: z.boolean(),
        root: messageSchema.optional(),
      }),
      handler: async ({ org, params, query }) =>
        services.chat.listMessages(deps, org, params.channelId, query),
    }),
    route({
      method: 'POST',
      path: `${P}/channels/:channelId/messages`,
      operationId: 'sendMessage',
      summary: 'Send a message (idempotent per clientMessageId)',
      tags: ['Chat'],
      auth: 'org',
      params: channelParams,
      body: sendMessageSchema,
      response: messageSchema,
      status: 201,
      handler: async ({ org, params, body }) =>
        services.chat.sendMessage(deps, org, params.channelId, body),
    }),
    route({
      method: 'GET',
      path: `${P}/channels/:channelId/pins`,
      operationId: 'listPinnedMessages',
      summary: 'Pinned messages',
      tags: ['Chat'],
      auth: 'org',
      params: channelParams,
      response: z.array(messageSchema),
      handler: async ({ org, params }) =>
        services.chat.listPinnedMessages(deps, org, params.channelId),
    }),
    route({
      method: 'GET',
      path: `${P}/messages/search`,
      operationId: 'searchMessages',
      summary: 'Search messages in channels the viewer can read',
      tags: ['Chat'],
      auth: 'org',
      params: orgParam,
      query: messageSearchQuerySchema,
      response: searchResultSchema,
      handler: async ({ org, query }) =>
        services.search.search(deps, org, {
          q: query.q,
          types: ['MESSAGE'],
          channelId: query.channelId,
          limit: query.limit,
        }),
    }),
    route({
      method: 'GET',
      path: `${P}/messages/:messageId`,
      operationId: 'getMessage',
      summary: 'A single message (deep links)',
      tags: ['Chat'],
      auth: 'org',
      params: messageParams,
      response: messageSchema,
      handler: async ({ org, params }) => services.chat.getMessage(deps, org, params.messageId),
    }),
    route({
      method: 'PATCH',
      path: `${P}/messages/:messageId`,
      operationId: 'editMessage',
      summary: 'Edit your message',
      tags: ['Chat'],
      auth: 'org',
      params: messageParams,
      body: editMessageSchema,
      response: messageSchema,
      handler: async ({ org, params, body }) =>
        services.chat.editMessage(deps, org, params.messageId, body),
    }),
    route({
      method: 'DELETE',
      path: `${P}/messages/:messageId`,
      operationId: 'deleteMessage',
      summary: 'Delete a message (author, or moderators in channels)',
      tags: ['Chat'],
      auth: 'org',
      params: messageParams,
      handler: async ({ org, params }) => services.chat.deleteMessage(deps, org, params.messageId),
    }),
    route({
      method: 'PUT',
      path: `${P}/messages/:messageId/reactions`,
      operationId: 'addMessageReaction',
      summary: 'React to a message (idempotent)',
      tags: ['Chat'],
      auth: 'org',
      params: messageParams,
      body: reactionSchema,
      response: messageSchema,
      handler: async ({ org, params, body }) =>
        services.chat.setMessageReaction(deps, org, params.messageId, body.emoji, true),
    }),
    route({
      method: 'DELETE',
      path: `${P}/messages/:messageId/reactions`,
      operationId: 'removeMessageReaction',
      summary: 'Remove your reaction',
      tags: ['Chat'],
      auth: 'org',
      params: messageParams,
      query: reactionSchema,
      response: messageSchema,
      handler: async ({ org, params, query }) =>
        services.chat.setMessageReaction(deps, org, params.messageId, query.emoji, false),
    }),
    route({
      method: 'PUT',
      path: `${P}/messages/:messageId/pin`,
      operationId: 'setMessagePinned',
      summary: 'Pin or unpin a message',
      tags: ['Chat'],
      auth: 'org',
      params: messageParams,
      body: z.strictObject({ pinned: z.boolean() }),
      response: messageSchema,
      handler: async ({ org, params, body }) =>
        services.chat.setMessagePinned(deps, org, params.messageId, body.pinned),
    }),
  ];
}

export function notificationRoutes(deps: CoreDeps): AnyRoute[] {
  return [
    route({
      method: 'GET',
      path: `${P}/notifications`,
      operationId: 'listNotifications',
      summary: 'Inbox (newest first) with the unread count',
      tags: ['Notifications'],
      auth: 'org',
      params: orgParam,
      query: listNotificationsQuerySchema,
      response: z.object({
        data: z.array(notificationSchema),
        pageInfo: pageInfoSchema,
        unreadCount: z.number().int(),
      }),
      handler: async ({ org, query }) => services.notifications.listNotifications(deps, org, query),
    }),
    route({
      method: 'POST',
      path: `${P}/notifications/read`,
      operationId: 'markNotificationsRead',
      summary: 'Mark notifications read: ids, a group, or all',
      tags: ['Notifications'],
      auth: 'org',
      params: orgParam,
      body: z.strictObject({
        ids: z.array(z.uuid()).max(500).optional(),
        groupKey: z.string().max(80).optional(),
        all: z.boolean().optional(),
      }),
      response: z.object({ updated: z.number().int(), unreadCount: z.number().int() }),
      handler: async ({ org, body }) =>
        services.notifications.markNotificationsRead(deps, org, body),
    }),
    route({
      method: 'POST',
      path: `${P}/notifications/:notificationId/unread`,
      operationId: 'markNotificationUnread',
      summary: 'Mark a notification unread',
      tags: ['Notifications'],
      auth: 'org',
      params: orgAnd({ notificationId: z.uuid() }),
      handler: async ({ org, params }) =>
        services.notifications.markNotificationUnread(deps, org, params.notificationId),
    }),
    route({
      method: 'POST',
      path: `${P}/notifications/:notificationId/archive`,
      operationId: 'archiveNotification',
      summary: 'Archive or unarchive a notification',
      tags: ['Notifications'],
      auth: 'org',
      params: orgAnd({ notificationId: z.uuid() }),
      body: z.strictObject({ archived: z.boolean() }),
      handler: async ({ org, params, body }) =>
        services.notifications.setNotificationArchived(
          deps,
          org,
          params.notificationId,
          body.archived,
        ),
    }),
    route({
      method: 'GET',
      path: `${P}/notification-settings`,
      operationId: 'getNotificationSettings',
      summary: 'Delivery preferences per notification type',
      tags: ['Notifications'],
      auth: 'org',
      params: orgParam,
      handler: async ({ org }) => services.notifications.getNotificationSettings(deps, org),
    }),
    route({
      method: 'PATCH',
      path: `${P}/notification-settings`,
      operationId: 'updateNotificationSettings',
      summary: 'Change delivery preferences',
      tags: ['Notifications'],
      auth: 'org',
      params: orgParam,
      body: notificationSettingsSchema.partial(),
      response: notificationSettingsSchema,
      handler: async ({ org, body }) =>
        services.notifications.updateNotificationSettings(deps, org, body),
    }),
  ];
}

export function searchRoutes(deps: CoreDeps): AnyRoute[] {
  return [
    route({
      method: 'GET',
      path: `${P}/search`,
      operationId: 'search',
      summary:
        'Global search across issues, projects, docs, people, channels and messages (access-filtered)',
      tags: ['Search'],
      auth: 'org',
      params: orgParam,
      query: searchQuerySchema,
      response: searchResultSchema,
      handler: async ({ org, query }) => services.search.search(deps, org, query),
    }),
  ];
}

export function attachmentRoutes(deps: CoreDeps): AnyRoute[] {
  return [
    route({
      method: 'POST',
      path: `${P}/attachments`,
      operationId: 'uploadAttachment',
      summary:
        'Upload a file (multipart field "file"); optionally attach it to a resource directly',
      tags: ['Attachments'],
      auth: 'org',
      params: orgParam,
      query: attachmentUploadQuerySchema,
      rawBody: 'multipart',
      response: attachmentSchema,
      status: 201,
      handler: async ({ req, org, query }) => {
        if (!req.isMultipart()) throw ValidationError.field('file', 'Expected multipart/form-data');
        const file = await req.file();
        if (!file) throw ValidationError.field('file', 'No file was uploaded');
        if ((query.targetType === undefined) !== (query.targetId === undefined))
          throw ValidationError.field('targetId', 'targetType and targetId go together');
        const target =
          query.targetType && query.targetId
            ? { type: query.targetType, id: query.targetId }
            : undefined;
        const dto = await services.attachments.uploadAttachment(
          deps,
          org,
          { filename: file.filename, contentType: file.mimetype, body: file.file },
          target,
        );
        if (file.file.truncated) {
          await services.attachments.deleteAttachment(deps, org, dto.id);
          throw ValidationError.field('file', 'File is too large');
        }
        return dto;
      },
    }),
    route({
      method: 'GET',
      path: `${P}/attachments/:attachmentId`,
      operationId: 'getAttachment',
      summary: 'Attachment metadata',
      tags: ['Attachments'],
      auth: 'org',
      params: orgAnd({ attachmentId: z.uuid() }),
      response: attachmentSchema,
      handler: async ({ org, params }) =>
        services.attachments.getAttachment(deps, org, params.attachmentId),
    }),
    route({
      method: 'GET',
      path: `${P}/attachments/:attachmentId/content`,
      operationId: 'downloadAttachment',
      summary: 'Download (images inline; everything else as an attachment)',
      tags: ['Attachments'],
      auth: 'org',
      params: orgAnd({ attachmentId: z.uuid() }),
      produces: 'application/octet-stream',
      handler: async ({ reply, org, params }) => {
        const file = await services.attachments.openAttachment(deps, org, params.attachmentId);
        for (const [k, v] of Object.entries(file.headers)) reply.header(k, v);
        return reply.send(file.stream);
      },
    }),
    route({
      method: 'DELETE',
      path: `${P}/attachments/:attachmentId`,
      operationId: 'deleteAttachment',
      summary: 'Delete an attachment',
      tags: ['Attachments'],
      auth: 'org',
      params: orgAnd({ attachmentId: z.uuid() }),
      handler: async ({ org, params }) =>
        services.attachments.deleteAttachment(deps, org, params.attachmentId),
    }),
    route({
      method: 'GET',
      path: `${P}/attachments`,
      operationId: 'listAttachments',
      summary: 'Attachments of a resource',
      tags: ['Attachments'],
      auth: 'org',
      params: orgParam,
      query: z.object({
        targetType: attachmentUploadQuerySchema.shape.targetType.unwrap(),
        targetId: z.uuid(),
      }),
      response: z.array(attachmentSchema),
      handler: async ({ org, query }) => {
        if (!query.targetType) throw new NotFoundError('Attachment');
        return services.attachments.listAttachments(deps, org, {
          type: query.targetType,
          id: query.targetId,
        });
      },
    }),
  ];
}
