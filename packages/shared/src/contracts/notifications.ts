/**
 * API contracts for the notifications module (request/response zod schemas + inferred types).
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 *
 * Notifications are personal: every endpoint operates on the caller's own notifications in the
 * given organization. Realtime: `notification.created` / `notification.updated` /
 * `notification.read_all` events are published to the caller's `user:<id>` room.
 */
import { z } from 'zod';
import { LIMITS, NOTIFICATION_TYPES } from '../domain/constants';
import {
  csv,
  isoDateTime,
  pageOf,
  paginationQuery,
  queryBoolean,
  userSummarySchema,
  uuidSchema,
} from './common';

export const notificationTypeSchema = z.enum(NOTIFICATION_TYPES);

export const EMAIL_MODES = ['instant', 'daily', 'off'] as const;
export type EmailMode = (typeof EMAIL_MODES)[number];
export const emailModeSchema = z.enum(EMAIL_MODES);

/**
 * Render snapshot stored with each notification (so the inbox never joins every entity).
 * `url` is a path relative to the organization root: the client links to `/<orgSlug><url>`.
 * Type-specific extra keys (fromState/toState, health, role, commentId, messageId, …) are allowed.
 */
export const notificationDataSchema = z.looseObject({
  title: z.string(),
  url: z.string(),
  identifier: z.string().optional(),
  excerpt: z.string().optional(),
});
export type NotificationData = z.infer<typeof notificationDataSchema>;

export const notificationSchema = z.object({
  id: z.uuid(),
  type: notificationTypeSchema,
  actor: userSummarySchema.nullable(),
  entityType: z.string(),
  entityId: z.uuid(),
  groupKey: z.string(),
  data: notificationDataSchema,
  /**
   * False when the viewer can no longer read what the notification is about (moved to a private
   * team, removed from a channel…): `data` is then reduced to empty `title`/`url`.
   */
  accessible: z.boolean(),
  readAt: isoDateTime.nullable(),
  archivedAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
  /** Present only when listing with `grouped=true`: this item is the newest of its group. */
  group: z
    .object({
      count: z.number().int().min(1),
      unreadCount: z.number().int().min(0),
    })
    .optional(),
});
export type Notification = z.infer<typeof notificationSchema>;

export const NOTIFICATION_FILTERS = ['all', 'unread', 'archived'] as const;

/**
 * GET …/notifications
 *  - filter: `all` (inbox: not archived, default), `unread` (inbox, unread only), `archived`.
 *  - type: comma-separated notification types.
 *  - grouped: collapse items sharing a group key (e.g. `issue:<id>`) into the newest item plus
 *    group counts. Pagination is keyset over the (newest) item, newest first.
 */
export const listNotificationsQuery = paginationQuery.extend({
  filter: z.enum(NOTIFICATION_FILTERS).default('all'),
  type: csv(notificationTypeSchema, NOTIFICATION_TYPES.length).optional(),
  grouped: queryBoolean.default(false),
});
export type ListNotificationsQuery = z.infer<typeof listNotificationsQuery>;

export const notificationPage = pageOf(notificationSchema);

export const notificationParams = z.object({ orgId: uuidSchema, notificationId: uuidSchema });

export const unreadCountResponse = z.object({ data: z.object({ count: z.number().int().min(0) }) });

/** Bulk operations: ids that are not the caller's notifications are ignored (counted out). */
export const notificationIdsBody = z
  .object({ ids: z.array(uuidSchema).min(1).max(LIMITS.bulkMax) })
  .strict();

/** Mark every inbox notification read, optionally only those of some types. */
export const markAllReadBody = z
  .object({ types: z.array(notificationTypeSchema).min(1).max(NOTIFICATION_TYPES.length) })
  .partial()
  .strict()
  .optional();

export const bulkResultResponse = z.object({
  data: z.object({ updated: z.number().int().min(0) }),
});

export const notificationResponse = z.object({ data: notificationSchema });

// ------------------------------------------------------------------------------- settings

export const notificationChannelsSchema = z.object({ inApp: z.boolean(), email: z.boolean() });

/**
 * Resolved per-user, per-organization settings (defaults filled in).
 *  - types[t].inApp: create the notification at all (in-app inbox). When false nothing is
 *    created for that type, so no email is sent for it either.
 *  - types[t].email: the notification may be emailed (instantly for mentions/assignments in
 *    `instant` mode, or as part of the daily digest in `daily` mode).
 *  - emailMode: `instant` (default) emails mentions/assignments right away (throttled, excess is
 *    batched); `daily` sends one digest at `digestHour` in the user's time zone; `off` never emails.
 */
export const notificationSettingsSchema = z.object({
  emailMode: emailModeSchema,
  digestHour: z.number().int().min(0).max(23),
  types: z.record(notificationTypeSchema, notificationChannelsSchema),
});
export type NotificationSettings = z.infer<typeof notificationSettingsSchema>;

/** PUT body: every field optional; provided fields replace the stored ones (types merge per type). */
export const updateNotificationSettingsBody = z
  .object({
    emailMode: emailModeSchema,
    digestHour: z.number().int().min(0).max(23),
    types: z.partialRecord(
      notificationTypeSchema,
      z.object({ inApp: z.boolean(), email: z.boolean() }).partial().strict(),
    ),
  })
  .partial()
  .strict();
export type UpdateNotificationSettingsInput = z.infer<typeof updateNotificationSettingsBody>;

export const notificationSettingsResponse = z.object({ data: notificationSettingsSchema });

// ------------------------------------------------------------------------- dev email previews

/** Development-only email previews (GET /api/v1/dev/emails). Never available in production. */
export const devEmailSummarySchema = z.object({
  id: z.uuid(),
  to: z.string(),
  subject: z.string(),
  template: z.string(),
  status: z.enum(['pending', 'sent', 'failed']),
  createdAt: isoDateTime,
});
export const devEmailSchema = devEmailSummarySchema.extend({
  locale: z.string(),
  html: z.string(),
  text: z.string(),
  /** Absolute links found in the text body (verification / invitation links for E2E tests). */
  links: z.array(z.string()),
});
export const listDevEmailsQuery = z.object({
  to: z.string().trim().toLowerCase().max(LIMITS.emailMax).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(100),
});
export const clearDevEmailsQuery = z.object({
  to: z.string().trim().toLowerCase().max(LIMITS.emailMax).optional(),
});
