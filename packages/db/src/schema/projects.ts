import { sql } from 'drizzle-orm';
import {
  check,
  date,
  doublePrecision,
  index,
  jsonb,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import type { RichTextDoc } from '@nexus/shared';
import { createdAt, pk, tsz, updatedAt } from './_helpers';
import { projectHealthEnum, projectStatusEnum } from './enums';
import { users } from './identity';
import { organizations } from './organizations';
import { teams } from './teams';

export const projects = pgTable(
  'projects',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    description: jsonb('description').$type<RichTextDoc>(),
    descriptionText: text('description_text').notNull().default(''),
    icon: varchar('icon', { length: 64 }),
    color: varchar('color', { length: 7 }),
    status: projectStatusEnum('status').notNull().default('planned'),
    health: projectHealthEnum('health'),
    leadId: uuid('lead_id').references(() => users.id, { onDelete: 'set null' }),
    /** Calendar dates (no timezone) — see docs/architecture.md#time. */
    startDate: date('start_date', { mode: 'string' }),
    targetDate: date('target_date', { mode: 'string' }),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    archivedAt: tsz('archived_at'),
    completedAt: tsz('completed_at'),
  },
  (t) => [
    index('projects_org_updated_idx').on(t.organizationId, t.updatedAt),
    index('projects_lead_idx').on(t.leadId),
    index('projects_org_target_idx')
      .on(t.organizationId, t.targetDate)
      .where(sql`${t.targetDate} IS NOT NULL`),
    check(
      'projects_dates_order',
      sql`${t.startDate} IS NULL OR ${t.targetDate} IS NULL OR ${t.startDate} <= ${t.targetDate}`,
    ),
  ],
);

export const projectTeams = pgTable(
  'project_teams',
  {
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    teamId: uuid('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.teamId], name: 'project_teams_pk' }),
    index('project_teams_team_idx').on(t.teamId),
  ],
);

export const projectMembers = pgTable(
  'project_members',
  {
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.userId], name: 'project_members_pk' }),
    index('project_members_user_idx').on(t.userId, t.organizationId),
  ],
);

export const milestones = pgTable(
  'milestones',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    description: text('description'),
    targetDate: date('target_date', { mode: 'string' }),
    position: doublePrecision('position').notNull().default(0),
    completedAt: tsz('completed_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('milestones_project_idx').on(t.projectId, t.position)],
);

/** "project depends on depends_on_project" (the latter blocks the former). */
export const projectDependencies = pgTable(
  'project_dependencies',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    dependsOnProjectId: uuid('depends_on_project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('project_dependencies_pair_key').on(t.projectId, t.dependsOnProjectId),
    index('project_dependencies_reverse_idx').on(t.dependsOnProjectId),
    check('project_dependencies_not_self', sql`${t.projectId} <> ${t.dependsOnProjectId}`),
  ],
);

/** Status posts ("project updates") with a health snapshot. */
export const projectUpdates = pgTable(
  'project_updates',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id').references(() => users.id, { onDelete: 'set null' }),
    health: projectHealthEnum('health').notNull(),
    body: jsonb('body').$type<RichTextDoc>().notNull(),
    bodyText: text('body_text').notNull().default(''),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: tsz('deleted_at'),
  },
  (t) => [index('project_updates_project_idx').on(t.projectId, t.createdAt)],
);
