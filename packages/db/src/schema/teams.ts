import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { createdAt, pk, tsz, updatedAt } from './_helpers';
import { teamRoleEnum, visibilityEnum, workflowStateTypeEnum } from './enums';
import { users } from './identity';
import { organizations } from './organizations';

export const teams = pgTable(
  'teams',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    /** Issue identifier prefix, e.g. "ENG" in ENG-123. */
    key: varchar('key', { length: 6 }).notNull(),
    description: text('description'),
    icon: varchar('icon', { length: 64 }),
    color: varchar('color', { length: 7 }),
    visibility: visibilityEnum('visibility').notNull().default('public'),
    /** Last issued issue number; incremented atomically with UPDATE … RETURNING. */
    issueCounter: integer('issue_counter').notNull().default(0),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    archivedAt: tsz('archived_at'),
  },
  (t) => [
    uniqueIndex('teams_org_key_key').on(t.organizationId, t.key),
    uniqueIndex('teams_org_name_key').on(t.organizationId, sql`lower(${t.name})`),
    index('teams_org_idx').on(t.organizationId),
    check('teams_key_format', sql`${t.key} ~ '^[A-Z][A-Z0-9]{1,5}$'`),
    check('teams_issue_counter_nonneg', sql`${t.issueCounter} >= 0`),
  ],
);

/**
 * Former team keys, so identifiers in existing links ("ENG-42" after the team became "PLAT") keep
 * resolving. A live team key always wins over an alias; the latest rename of a key wins.
 */
export const teamKeyAliases = pgTable(
  'team_key_aliases',
  {
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    key: varchar('key', { length: 6 }).notNull(),
    teamId: uuid('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [
    // Lookup by (org, key); also serves the organization FK.
    primaryKey({ columns: [t.organizationId, t.key], name: 'team_key_aliases_pkey' }),
    // Team deletion cascade.
    index('team_key_aliases_team_idx').on(t.teamId),
  ],
);

export const teamMembers = pgTable(
  'team_members',
  {
    teamId: uuid('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    role: teamRoleEnum('role').notNull().default('member'),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.teamId, t.userId], name: 'team_members_pk' }),
    // "My teams in this org" — sidebar and authorization context loading.
    index('team_members_user_org_idx').on(t.userId, t.organizationId),
  ],
);

export const workflowStates = pgTable(
  'workflow_states',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    teamId: uuid('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 40 }).notNull(),
    type: workflowStateTypeEnum('type').notNull(),
    color: varchar('color', { length: 7 }).notNull(),
    position: doublePrecision('position').notNull().default(0),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('workflow_states_team_name_key').on(t.teamId, sql`lower(${t.name})`),
    // One default state per team, enforced by the database.
    uniqueIndex('workflow_states_team_default_key')
      .on(t.teamId)
      .where(sql`${t.isDefault}`),
    index('workflow_states_team_idx').on(t.teamId),
  ],
);

/** Labels are org-wide (team_id NULL) or team-scoped. */
export const labels = pgTable(
  'labels',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    teamId: uuid('team_id').references(() => teams.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 60 }).notNull(),
    color: varchar('color', { length: 7 }).notNull(),
    description: varchar('description', { length: 255 }),
    createdAt: createdAt(),
    archivedAt: tsz('archived_at'),
  },
  (t) => [
    // NULL team ids are distinct in a plain unique index, so org-wide labels get their own index.
    uniqueIndex('labels_team_name_key')
      .on(t.teamId, sql`lower(${t.name})`)
      .where(sql`${t.teamId} IS NOT NULL`),
    uniqueIndex('labels_org_name_key')
      .on(t.organizationId, sql`lower(${t.name})`)
      .where(sql`${t.teamId} IS NULL`),
    index('labels_org_idx').on(t.organizationId),
  ],
);
