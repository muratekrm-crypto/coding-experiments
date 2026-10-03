import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { createdAt, pk, tsvector, tsz, updatedAt } from './_helpers';
import { channelTypeEnum, memberRoleEnum } from './enums';
import { users } from './identity';
import { organizations } from './organizations';
import { teams } from './teams';

export const channels = pgTable(
  'channels',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    type: channelTypeEnum('type').notNull(),
    /** Null for DMs; group DMs may be named. */
    name: varchar('name', { length: 80 }),
    topic: varchar('topic', { length: 250 }),
    description: varchar('description', { length: 1000 }),
    teamId: uuid('team_id').references(() => teams.id, { onDelete: 'set null' }),
    /** Sorted participant ids for DMs / group DMs so a conversation is created only once. */
    dmKey: varchar('dm_key', { length: 2048 }),
    /** Last assigned message sequence number (monotonic per channel). */
    lastMessageSeq: bigint('last_message_seq', { mode: 'number' }).notNull().default(0),
    lastMessageAt: tsz('last_message_at'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    archivedAt: tsz('archived_at'),
  },
  (t) => [
    uniqueIndex('channels_org_name_key')
      .on(t.organizationId, sql`lower(${t.name})`)
      .where(sql`${t.type} IN ('public', 'private') AND ${t.archivedAt} IS NULL`),
    uniqueIndex('channels_org_dm_key')
      .on(t.organizationId, t.dmKey)
      .where(sql`${t.dmKey} IS NOT NULL`),
    index('channels_org_type_idx').on(t.organizationId, t.type),
    check('channels_named', sql`${t.type} NOT IN ('public', 'private') OR ${t.name} IS NOT NULL`),
    check('channels_dm_key', sql`${t.type} NOT IN ('dm', 'group_dm') OR ${t.dmKey} IS NOT NULL`),
  ],
);

export const channelMembers = pgTable(
  'channel_members',
  {
    channelId: uuid('channel_id')
      .notNull()
      .references(() => channels.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    role: memberRoleEnum('role').notNull().default('member'),
    /** Read marker: highest message seq the member has read. */
    lastReadSeq: bigint('last_read_seq', { mode: 'number' }).notNull().default(0),
    lastReadAt: tsz('last_read_at'),
    muted: boolean('muted').notNull().default(false),
    joinedAt: tsz('joined_at').notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.channelId, t.userId], name: 'channel_members_pk' }),
    index('channel_members_user_org_idx').on(t.userId, t.organizationId),
  ],
);

export const messages = pgTable(
  'messages',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    channelId: uuid('channel_id')
      .notNull()
      .references(() => channels.id, { onDelete: 'cascade' }),
    seq: bigint('seq', { mode: 'number' }).notNull(),
    authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
    body: text('body').notNull(),
    mentionedUserIds: uuid('mentioned_user_ids')
      .array()
      .notNull()
      .default(sql`'{}'::uuid[]`),
    threadRootId: uuid('thread_root_id'),
    replyCount: integer('reply_count').notNull().default(0),
    lastReplyAt: tsz('last_reply_at'),
    editedAt: tsz('edited_at'),
    /** Tombstone: deleted messages keep their row (thread integrity) but lose their body. */
    deletedAt: tsz('deleted_at'),
    pinnedAt: tsz('pinned_at'),
    pinnedById: uuid('pinned_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    searchVector: tsvector('search_vector').generatedAlwaysAs(
      sql`to_tsvector('simple', CASE WHEN deleted_at IS NULL THEN left(body, 20000) ELSE '' END)`,
    ),
  },
  (t) => [
    foreignKey({
      columns: [t.threadRootId],
      foreignColumns: [t.id],
      name: 'messages_thread_root_fk',
    }).onDelete('cascade'),
    // History pagination (keyset on seq) — also guarantees seq uniqueness per channel.
    uniqueIndex('messages_channel_seq_key').on(t.channelId, t.seq),
    index('messages_thread_idx')
      .on(t.threadRootId, t.createdAt)
      .where(sql`${t.threadRootId} IS NOT NULL`),
    index('messages_pinned_idx')
      .on(t.channelId)
      .where(sql`${t.pinnedAt} IS NOT NULL`),
    index('messages_author_idx').on(t.authorId),
    index('messages_search_idx').using('gin', t.searchVector),
  ],
);

export const messageReactions = pgTable(
  'message_reactions',
  {
    messageId: uuid('message_id')
      .notNull()
      .references(() => messages.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    emoji: varchar('emoji', { length: 32 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.messageId, t.userId, t.emoji], name: 'message_reactions_pk' })],
);
