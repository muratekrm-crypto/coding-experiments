import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  date,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import type { RecurrenceRule, RichTextDoc } from '@nexus/shared';
import { createdAt, pk, tsvector, tsz, updatedAt } from './_helpers';
import { attachmentStatusEnum, customFieldTypeEnum, issueRelationTypeEnum } from './enums';
import { messages } from './chat';
import { documents } from './documents';
import { users } from './identity';
import { organizations } from './organizations';
import { milestones, projects, projectUpdates } from './projects';
import { labels, teams, workflowStates } from './teams';

export interface IssueRecurrence {
  rule: RecurrenceRule;
  /** Next calendar date on which a new instance will be created. */
  nextDate: string | null;
}

export const issues = pgTable(
  'issues',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    teamId: uuid('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    /** Per-team sequence number; identifier = team.key + '-' + number. */
    number: integer('number').notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    description: jsonb('description').$type<RichTextDoc>(),
    descriptionText: text('description_text').notNull().default(''),
    stateId: uuid('state_id')
      .notNull()
      .references(() => workflowStates.id, { onDelete: 'no action' }),
    /** 0 none, 1 urgent, 2 high, 3 medium, 4 low */
    priority: smallint('priority').notNull().default(0),
    assigneeId: uuid('assignee_id').references(() => users.id, { onDelete: 'set null' }),
    creatorId: uuid('creator_id').references(() => users.id, { onDelete: 'set null' }),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'set null' }),
    milestoneId: uuid('milestone_id').references(() => milestones.id, { onDelete: 'set null' }),
    parentId: uuid('parent_id'),
    estimate: real('estimate'),
    dueDate: date('due_date', { mode: 'string' }),
    startDate: date('start_date', { mode: 'string' }),
    /** Manual ordering within a board column / list (fractional indexing). */
    sortOrder: doublePrecision('sort_order').notNull().default(0),
    recurrence: jsonb('recurrence').$type<IssueRecurrence>(),
    nextRecurrenceDate: date('next_recurrence_date', { mode: 'string' }),
    customFields: jsonb('custom_fields').$type<Record<string, unknown>>().notNull().default({}),
    /** Optimistic concurrency token, incremented on every update. */
    version: integer('version').notNull().default(1),
    startedAt: tsz('started_at'),
    completedAt: tsz('completed_at'),
    canceledAt: tsz('canceled_at'),
    archivedAt: tsz('archived_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    searchVector: tsvector('search_vector').generatedAlwaysAs(
      sql`setweight(to_tsvector('simple', coalesce(title, '')), 'A') || setweight(to_tsvector('simple', left(coalesce(description_text, ''), 100000)), 'B')`,
    ),
  },
  (t) => [
    foreignKey({
      columns: [t.parentId],
      foreignColumns: [t.id],
      name: 'issues_parent_fk',
    }).onDelete('set null'),
    uniqueIndex('issues_team_number_key').on(t.teamId, t.number),
    // Team list views (default sort: recently updated) and board columns.
    index('issues_team_updated_idx')
      .on(t.teamId, t.updatedAt)
      .where(sql`${t.archivedAt} IS NULL`),
    index('issues_team_state_order_idx')
      .on(t.teamId, t.stateId, t.sortOrder)
      .where(sql`${t.archivedAt} IS NULL`),
    // Board / manual-order lists: a team's issues across all states by (sort_order, id). Without
    // it every page sorted the whole team (database review: 45.9 ms → 0.28 ms per page at 27k
    // issues; the board loads up to 25 pages).
    index('issues_team_sort_order_idx')
      .on(t.teamId, t.sortOrder, t.id)
      .where(sql`${t.archivedAt} IS NULL`),
    // "My issues" across teams.
    index('issues_assignee_idx')
      .on(t.assigneeId, t.organizationId, t.updatedAt)
      .where(sql`${t.archivedAt} IS NULL AND ${t.assigneeId} IS NOT NULL`),
    index('issues_project_idx')
      .on(t.projectId)
      .where(sql`${t.projectId} IS NOT NULL`),
    index('issues_milestone_idx')
      .on(t.milestoneId)
      .where(sql`${t.milestoneId} IS NOT NULL`),
    index('issues_parent_idx')
      .on(t.parentId)
      .where(sql`${t.parentId} IS NOT NULL`),
    index('issues_creator_idx').on(t.creatorId),
    index('issues_state_idx').on(t.stateId),
    // Calendar views.
    index('issues_org_due_idx')
      .on(t.organizationId, t.dueDate)
      .where(sql`${t.dueDate} IS NOT NULL AND ${t.archivedAt} IS NULL`),
    // Recurring issue scheduler.
    index('issues_recurrence_idx')
      .on(t.nextRecurrenceDate)
      .where(sql`${t.nextRecurrenceDate} IS NOT NULL`),
    index('issues_search_idx').using('gin', t.searchVector),
    index('issues_title_trgm_idx').using('gin', t.title.op('gin_trgm_ops')),
    check('issues_priority_range', sql`${t.priority} BETWEEN 0 AND 4`),
    check('issues_number_positive', sql`${t.number} > 0`),
    check('issues_not_own_parent', sql`${t.parentId} IS NULL OR ${t.parentId} <> ${t.id}`),
    check(
      'issues_estimate_range',
      sql`${t.estimate} IS NULL OR (${t.estimate} >= 0 AND ${t.estimate} <= 1000)`,
    ),
    check(
      'issues_dates_order',
      sql`${t.startDate} IS NULL OR ${t.dueDate} IS NULL OR ${t.startDate} <= ${t.dueDate}`,
    ),
  ],
);

/**
 * The former (team, number) of issues moved to another team, so their old identifiers keep
 * resolving. Numbers are never reused within a team (the counter only grows), so an alias can never
 * shadow a live issue.
 */
export const issueNumberAliases = pgTable(
  'issue_number_aliases',
  {
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    teamId: uuid('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    issueId: uuid('issue_id')
      .notNull()
      .references(() => issues.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [
    // Lookup by (team, number); also serves the team FK.
    primaryKey({ columns: [t.teamId, t.number], name: 'issue_number_aliases_pkey' }),
    // Issue deletion cascade.
    index('issue_number_aliases_issue_idx').on(t.issueId),
    // Organization purge / cascade.
    index('issue_number_aliases_org_idx').on(t.organizationId),
  ],
);

export const issueLabels = pgTable(
  'issue_labels',
  {
    issueId: uuid('issue_id')
      .notNull()
      .references(() => issues.id, { onDelete: 'cascade' }),
    labelId: uuid('label_id')
      .notNull()
      .references(() => labels.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.issueId, t.labelId], name: 'issue_labels_pk' }),
    index('issue_labels_label_idx').on(t.labelId),
  ],
);

/** Directed relation: issue `issueId` <type> issue `relatedIssueId` (e.g. A blocks B). */
export const issueRelations = pgTable(
  'issue_relations',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    issueId: uuid('issue_id')
      .notNull()
      .references(() => issues.id, { onDelete: 'cascade' }),
    relatedIssueId: uuid('related_issue_id')
      .notNull()
      .references(() => issues.id, { onDelete: 'cascade' }),
    type: issueRelationTypeEnum('type').notNull(),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('issue_relations_triple_key').on(t.issueId, t.relatedIssueId, t.type),
    index('issue_relations_related_idx').on(t.relatedIssueId),
    check('issue_relations_not_self', sql`${t.issueId} <> ${t.relatedIssueId}`),
  ],
);

export const issueSubscribers = pgTable(
  'issue_subscribers',
  {
    issueId: uuid('issue_id')
      .notNull()
      .references(() => issues.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.issueId, t.userId], name: 'issue_subscribers_pk' }),
    index('issue_subscribers_user_idx').on(t.userId),
  ],
);

export const customFieldDefinitions = pgTable(
  'custom_field_definitions',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    teamId: uuid('team_id').references(() => teams.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 60 }).notNull(),
    type: customFieldTypeEnum('type').notNull(),
    /** For select fields: [{ id, name, color }]. */
    options: jsonb('options')
      .$type<Array<{ id: string; name: string; color?: string }>>()
      .notNull()
      .default([]),
    position: doublePrecision('position').notNull().default(0),
    createdAt: createdAt(),
    archivedAt: tsz('archived_at'),
  },
  (t) => [index('custom_field_definitions_org_idx').on(t.organizationId, t.teamId)],
);

export const issueTemplates = pgTable(
  'issue_templates',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    teamId: uuid('team_id').references(() => teams.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    title: varchar('title', { length: 255 }).notNull().default(''),
    description: jsonb('description').$type<RichTextDoc>(),
    /** Default field values: priority, labelIds, estimate, stateId, assigneeId, projectId. */
    defaults: jsonb('defaults').$type<Record<string, unknown>>().notNull().default({}),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('issue_templates_org_team_idx').on(t.organizationId, t.teamId)],
);

/**
 * Comments attach to exactly one parent (issue, document or project update). Separate nullable
 * FKs + a CHECK keep referential integrity that a polymorphic (type, id) pair would lose.
 */
export const comments = pgTable(
  'comments',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    issueId: uuid('issue_id').references(() => issues.id, { onDelete: 'cascade' }),
    documentId: uuid('document_id'),
    projectUpdateId: uuid('project_update_id').references(() => projectUpdates.id, {
      onDelete: 'cascade',
    }),
    /** Thread root; replies are one level deep. */
    parentId: uuid('parent_id'),
    authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
    body: jsonb('body').$type<RichTextDoc>().notNull(),
    bodyText: text('body_text').notNull().default(''),
    editedAt: tsz('edited_at'),
    deletedAt: tsz('deleted_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    foreignKey({
      columns: [t.documentId],
      foreignColumns: [documents.id],
      name: 'comments_document_fk',
    }).onDelete('cascade'),
    foreignKey({
      columns: [t.parentId],
      foreignColumns: [t.id],
      name: 'comments_parent_fk',
    }).onDelete('cascade'),
    index('comments_issue_idx')
      .on(t.issueId, t.createdAt)
      .where(sql`${t.issueId} IS NOT NULL`),
    index('comments_document_idx')
      .on(t.documentId, t.createdAt)
      .where(sql`${t.documentId} IS NOT NULL`),
    index('comments_project_update_idx')
      .on(t.projectUpdateId)
      .where(sql`${t.projectUpdateId} IS NOT NULL`),
    index('comments_parent_idx')
      .on(t.parentId)
      .where(sql`${t.parentId} IS NOT NULL`),
    index('comments_author_idx').on(t.authorId),
    check(
      'comments_single_parent',
      sql`num_nonnulls(${t.issueId}, ${t.documentId}, ${t.projectUpdateId}) = 1`,
    ),
  ],
);

export const commentReactions = pgTable(
  'comment_reactions',
  {
    commentId: uuid('comment_id')
      .notNull()
      .references(() => comments.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    emoji: varchar('emoji', { length: 32 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.commentId, t.userId, t.emoji], name: 'comment_reactions_pk' })],
);

/**
 * File metadata. Bytes live in the storage driver under `storage_key` (random, never derived
 * from user input). Uploads start `pending` and become `linked` when attached to content;
 * the cleanup job removes pending uploads older than 24h.
 */
export const attachments = pgTable(
  'attachments',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    uploaderId: uuid('uploader_id').references(() => users.id, { onDelete: 'set null' }),
    storageKey: varchar('storage_key', { length: 255 }).notNull(),
    filename: varchar('filename', { length: 255 }).notNull(),
    contentType: varchar('content_type', { length: 127 }).notNull(),
    sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
    sha256: varchar('sha256', { length: 64 }).notNull(),
    status: attachmentStatusEnum('status').notNull().default('pending'),
    // Targets are set to NULL (not cascaded) when the content is permanently deleted: a linked
    // attachment without a target is orphaned, and the cleanup job removes its bytes from storage
    // before deleting the row (a cascade would drop the row and leave the file behind forever).
    issueId: uuid('issue_id').references(() => issues.id, { onDelete: 'set null' }),
    commentId: uuid('comment_id').references(() => comments.id, { onDelete: 'set null' }),
    messageId: uuid('message_id'),
    documentId: uuid('document_id'),
    createdAt: createdAt(),
    deletedAt: tsz('deleted_at'),
  },
  (t) => [
    foreignKey({
      columns: [t.messageId],
      foreignColumns: [messages.id],
      name: 'attachments_message_fk',
    }).onDelete('set null'),
    foreignKey({
      columns: [t.documentId],
      foreignColumns: [documents.id],
      name: 'attachments_document_fk',
    }).onDelete('set null'),
    uniqueIndex('attachments_storage_key_key').on(t.storageKey),
    // Organization purge: files are removed per organization in batches before the cascade
    // (each batch was a full scan of every tenant's attachments without it). Uploads are rare
    // writes, so the index is cheap.
    index('attachments_org_idx').on(t.organizationId),
    index('attachments_issue_idx')
      .on(t.issueId)
      .where(sql`${t.issueId} IS NOT NULL`),
    index('attachments_comment_idx')
      .on(t.commentId)
      .where(sql`${t.commentId} IS NOT NULL`),
    index('attachments_message_idx')
      .on(t.messageId)
      .where(sql`${t.messageId} IS NOT NULL`),
    index('attachments_document_idx')
      .on(t.documentId)
      .where(sql`${t.documentId} IS NOT NULL`),
    index('attachments_pending_idx')
      .on(t.createdAt)
      .where(sql`${t.status} = 'pending'`),
    // Cleanup of orphaned files (content deleted): normally empty, so the hourly scan is free.
    index('attachments_orphaned_idx')
      .on(t.createdAt)
      .where(
        sql`${t.status} = 'linked' AND ${t.deletedAt} IS NULL AND ${t.issueId} IS NULL AND ${t.commentId} IS NULL AND ${t.messageId} IS NULL AND ${t.documentId} IS NULL`,
      ),
    check('attachments_size_positive', sql`${t.sizeBytes} > 0`),
    check(
      'attachments_single_target',
      sql`num_nonnulls(${t.issueId}, ${t.commentId}, ${t.messageId}, ${t.documentId}) <= 1`,
    ),
  ],
);
