import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import type { EmailTemplate, Locale, NotificationType } from '@nexus/shared';
import { createdAt, pk, tsz, updatedAt } from './_helpers';
import { emailStatusEnum, notificationTypeEnum } from './enums';
import { users } from './identity';
import { organizations } from './organizations';

export const notifications = pgTable(
  'notifications',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: notificationTypeEnum('type').notNull(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    /** What the notification is about, e.g. ('issue', id). Used for links and grouping. */
    entityType: varchar('entity_type', { length: 32 }).notNull(),
    entityId: uuid('entity_id').notNull(),
    /** Notifications with the same group key are collapsed in the inbox (e.g. "issue:<id>"). */
    groupKey: varchar('group_key', { length: 100 }).notNull(),
    /** Render snapshot (title, identifier, excerpt) so the inbox does not join every entity. */
    data: jsonb('data').$type<Record<string, unknown>>().notNull().default({}),
    /** Source domain event; with (user_id, type) it makes fan-out idempotent. */
    eventId: uuid('event_id'),
    readAt: tsz('read_at'),
    archivedAt: tsz('archived_at'),
    emailedAt: tsz('emailed_at'),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('notifications_event_user_type_key')
      .on(t.eventId, t.userId, t.type)
      .where(sql`${t.eventId} IS NOT NULL`),
    // Inbox listing (newest first) per user and org.
    index('notifications_user_org_created_idx').on(t.userId, t.organizationId, t.createdAt),
    // Unread badge count.
    index('notifications_unread_idx')
      .on(t.userId, t.organizationId)
      .where(sql`${t.readAt} IS NULL AND ${t.archivedAt} IS NULL`),
    // Digest job: unread, not yet emailed.
    index('notifications_digest_idx')
      .on(t.createdAt)
      .where(sql`${t.readAt} IS NULL AND ${t.emailedAt} IS NULL`),
    // Retention: batches of old notifications (archived after 90 days, all after 365).
    index('notifications_created_idx').on(t.createdAt),
  ],
);

export interface NotificationSettingsData {
  /** Per-type channel switches; missing keys fall back to defaults. */
  types?: Partial<Record<NotificationType, { inApp?: boolean; email?: boolean }>>;
  /** 'instant' sends an email per notification; 'daily' batches into a digest; 'off' disables email. */
  emailMode?: 'instant' | 'daily' | 'off';
  /** Local hour (0–23) for the daily digest. */
  digestHour?: number;
}

export const notificationSettings = pgTable(
  'notification_settings',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    settings: jsonb('settings').$type<NotificationSettingsData>().notNull().default({}),
    lastDigestAt: tsz('last_digest_at'),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('notification_settings_user_org_key').on(t.userId, t.organizationId)],
);

/**
 * Outgoing email log. Every email is rendered and recorded here before the provider is called,
 * giving development previews (/dev/emails), retries and an audit of what was sent.
 * Bodies may contain one-time links; the retention job purges rows after 14 days.
 */
export const emailOutbox = pgTable(
  'email_outbox',
  {
    id: pk(),
    toAddress: varchar('to_address', { length: 254 }).notNull(),
    template: varchar('template', { length: 32 }).$type<EmailTemplate>().notNull(),
    locale: varchar('locale', { length: 8 }).$type<Locale>().notNull().default('en'),
    subject: varchar('subject', { length: 255 }).notNull(),
    html: text('html').notNull(),
    text: text('text').notNull(),
    status: emailStatusEnum('status').notNull().default('pending'),
    provider: varchar('provider', { length: 32 }),
    providerMessageId: varchar('provider_message_id', { length: 255 }),
    attempts: integer('attempts').notNull().default(0),
    lastError: varchar('last_error', { length: 1000 }),
    organizationId: uuid('organization_id').references(() => organizations.id, {
      onDelete: 'cascade',
    }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    sentAt: tsz('sent_at'),
  },
  (t) => [
    index('email_outbox_created_idx').on(t.createdAt),
    index('email_outbox_to_idx').on(t.toAddress, t.createdAt),
    index('email_outbox_pending_idx')
      .on(t.createdAt)
      .where(sql`${t.status} = 'pending'`),
  ],
);
