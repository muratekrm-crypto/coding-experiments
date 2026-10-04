import { sql } from 'drizzle-orm';
import {
  doublePrecision,
  index,
  jsonb,
  pgTable,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { createdAt, pk, tsz, updatedAt } from './_helpers';
import { databasePropertyTypeEnum, databaseViewTypeEnum } from './enums';
import { users } from './identity';
import { organizations } from './organizations';
import { documents } from './documents';

/**
 * Notion/Airtable-style databases. Each database is hosted by a document of kind 'database'
 * (so it lives in the page tree and inherits the space's permissions).
 * Row values are a JSONB map { [propertyId]: value }, validated per property type by the
 * service layer (see apps/server/src/modules/databases).
 */
export const databases = pgTable(
  'databases',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    documentId: uuid('document_id')
      .notNull()
      .references(() => documents.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('databases_document_key').on(t.documentId)],
);

export interface SelectOption {
  id: string;
  name: string;
  color: string;
}

export interface PropertyConfig {
  /** Marks the database's title property (its value is the row `title` column). */
  isTitle?: boolean;
  options?: SelectOption[];
  numberFormat?: 'number' | 'percent' | 'currency';
  currency?: string;
}

export const databaseProperties = pgTable(
  'database_properties',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    databaseId: uuid('database_id')
      .notNull()
      .references(() => databases.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    type: databasePropertyTypeEnum('type').notNull(),
    config: jsonb('config').$type<PropertyConfig>().notNull().default({}),
    position: doublePrecision('position').notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('database_properties_db_idx').on(t.databaseId, t.position),
    uniqueIndex('database_properties_db_name_key').on(t.databaseId, sql`lower(${t.name})`),
  ],
);

export const databaseRows = pgTable(
  'database_rows',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    databaseId: uuid('database_id')
      .notNull()
      .references(() => databases.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 255 }).notNull().default(''),
    values: jsonb('values').$type<Record<string, unknown>>().notNull().default({}),
    position: doublePrecision('position').notNull().default(0),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    archivedAt: tsz('archived_at'),
  },
  (t) => [
    // Row lists in position order (live rows and the archived-rows view) and the ON DELETE
    // CASCADE from databases. Deliberately not partial: the former `archived_at IS NULL` index
    // could serve neither the archived view nor the cascade, which then scanned every tenant's
    // rows whenever a database page was deleted.
    index('database_rows_db_position_idx').on(t.databaseId, t.position),
    index('database_rows_values_idx').using('gin', sql`${t.values} jsonb_path_ops`),
  ],
);

export interface DatabaseViewConfig {
  filters?: Array<{ propertyId: string; op: string; value?: unknown }>;
  filterMatch?: 'all' | 'any';
  sorts?: Array<{ propertyId: string; direction: 'asc' | 'desc' }>;
  hiddenPropertyIds?: string[];
  propertyOrder?: string[];
  columnWidths?: Record<string, number>;
  groupByPropertyId?: string | null;
}

export const databaseViews = pgTable(
  'database_views',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    databaseId: uuid('database_id')
      .notNull()
      .references(() => databases.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    type: databaseViewTypeEnum('type').notNull().default('table'),
    config: jsonb('config').$type<DatabaseViewConfig>().notNull().default({}),
    position: doublePrecision('position').notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('database_views_db_idx').on(t.databaseId, t.position)],
);
