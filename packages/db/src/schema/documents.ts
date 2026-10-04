import { sql } from 'drizzle-orm';
import {
  bigserial,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import type { RichTextDoc } from '@nexus/shared';
import { bytea, createdAt, pk, tsvector, tsz, updatedAt } from './_helpers';
import { documentKindEnum, memberRoleEnum, visibilityEnum } from './enums';
import { users } from './identity';
import { organizations } from './organizations';
import { projects } from './projects';
import { teams } from './teams';

/** A space groups document trees (like a wiki section). Public spaces are visible org-wide. */
export const spaces = pgTable(
  'spaces',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    teamId: uuid('team_id').references(() => teams.id, { onDelete: 'set null' }),
    name: varchar('name', { length: 120 }).notNull(),
    icon: varchar('icon', { length: 64 }),
    description: varchar('description', { length: 500 }),
    visibility: visibilityEnum('visibility').notNull().default('public'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    archivedAt: tsz('archived_at'),
  },
  (t) => [
    index('spaces_org_idx').on(t.organizationId),
    uniqueIndex('spaces_org_name_key')
      .on(t.organizationId, sql`lower(${t.name})`)
      .where(sql`${t.archivedAt} IS NULL`),
  ],
);

export const spaceMembers = pgTable(
  'space_members',
  {
    spaceId: uuid('space_id')
      .notNull()
      .references(() => spaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    role: memberRoleEnum('role').notNull().default('member'),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.spaceId, t.userId], name: 'space_members_pk' }),
    index('space_members_user_idx').on(t.userId, t.organizationId),
  ],
);

export interface DocumentCover {
  type: 'color' | 'gradient' | 'image';
  value: string;
  /** Vertical focal point for image covers (0–100). */
  position?: number;
}

/**
 * Pages form a tree per space (parent_id). Collaborative content lives in a Yjs document:
 * `ydoc_state` is the compacted CRDT state; `document_updates` holds increments not yet
 * compacted. `content` / `content_text` are derived projections for rendering without Yjs,
 * search and API reads.
 */
export const documents = pgTable(
  'documents',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    spaceId: uuid('space_id')
      .notNull()
      .references(() => spaces.id, { onDelete: 'cascade' }),
    parentId: uuid('parent_id'),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'set null' }),
    kind: documentKindEnum('kind').notNull().default('page'),
    title: varchar('title', { length: 255 }).notNull().default(''),
    icon: varchar('icon', { length: 64 }),
    cover: jsonb('cover').$type<DocumentCover>(),
    content: jsonb('content').$type<RichTextDoc>(),
    contentText: text('content_text').notNull().default(''),
    ydocState: bytea('ydoc_state'),
    position: doublePrecision('position').notNull().default(0),
    /** Increments on each persisted snapshot; used by version history. */
    revision: integer('revision').notNull().default(0),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    updatedById: uuid('updated_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    archivedAt: tsz('archived_at'),
    searchVector: tsvector('search_vector').generatedAlwaysAs(
      sql`setweight(to_tsvector('simple', coalesce(title, '')), 'A') || setweight(to_tsvector('simple', left(coalesce(content_text, ''), 200000)), 'B')`,
    ),
  },
  (t) => [
    foreignKey({
      columns: [t.parentId],
      foreignColumns: [t.id],
      name: 'documents_parent_fk',
    }).onDelete('cascade'),
    // Sidebar tree: children of a parent (or root pages of a space) in order; also the space's
    // trash and the ON DELETE CASCADE from spaces. Deliberately not partial: the former
    // `archived_at IS NULL` version served neither, so deleting a space (organization purge)
    // scanned every tenant's documents once per space.
    index('documents_space_parent_position_idx').on(t.spaceId, t.parentId, t.position),
    index('documents_parent_idx')
      .on(t.parentId)
      .where(sql`${t.parentId} IS NOT NULL`),
    index('documents_project_idx')
      .on(t.projectId)
      .where(sql`${t.projectId} IS NOT NULL`),
    index('documents_org_updated_idx').on(t.organizationId, t.updatedAt),
    index('documents_search_idx').using('gin', t.searchVector),
    index('documents_title_trgm_idx').using('gin', t.title.op('gin_trgm_ops')),
  ],
);

/** Append-only Yjs update log awaiting compaction into documents.ydoc_state. */
export const documentUpdates = pgTable(
  'document_updates',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    update: bytea('update').notNull(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [index('document_updates_document_idx').on(t.documentId, t.id)],
);

export const documentVersions = pgTable(
  'document_versions',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    version: integer('version').notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    content: jsonb('content').$type<RichTextDoc>(),
    ydocState: bytea('ydoc_state'),
    reason: varchar('reason', { length: 16 }).$type<'autosave' | 'manual' | 'restore'>().notNull(),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('document_versions_doc_version_key').on(t.documentId, t.version),
    // Retention: old autosave snapshots (manual and restore versions are kept).
    index('document_versions_autosave_created_idx')
      .on(t.createdAt)
      .where(sql`${t.reason} = 'autosave'`),
  ],
);

export const documentFavorites = pgTable(
  'document_favorites',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    position: doublePrecision('position').notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.documentId], name: 'document_favorites_pk' }),
    index('document_favorites_user_org_idx').on(t.userId, t.organizationId),
    // ON DELETE CASCADE from documents (the primary key leads with user_id): deleting a page
    // tree otherwise scanned the whole favorites table once per deleted page.
    index('document_favorites_document_idx').on(t.documentId),
  ],
);
