import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import type { AutomationRule } from '@nexus/shared/automation';
import { createdAt, pk, tsz, updatedAt } from './_helpers';
import { automationRunStatusEnum } from './enums';
import { users } from './identity';
import { organizations } from './organizations';
import { teams } from './teams';

export const automations = pgTable(
  'automations',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    teamId: uuid('team_id').references(() => teams.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    enabled: boolean('enabled').notNull().default(true),
    rule: jsonb('rule').$type<AutomationRule>().notNull(),
    runCount: integer('run_count').notNull().default(0),
    lastRunAt: tsz('last_run_at'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('automations_org_idx').on(t.organizationId, t.enabled)],
);

/** Execution history; (automation_id, event_id) makes duplicate deliveries of an event a no-op. */
export const automationRuns = pgTable(
  'automation_runs',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    automationId: uuid('automation_id')
      .notNull()
      .references(() => automations.id, { onDelete: 'cascade' }),
    eventId: uuid('event_id').notNull(),
    entityId: uuid('entity_id'),
    status: automationRunStatusEnum('status').notNull(),
    reason: varchar('reason', { length: 64 }),
    depth: integer('depth').notNull().default(0),
    actionsResult: jsonb('actions_result').$type<unknown[]>().notNull().default([]),
    error: varchar('error', { length: 1000 }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('automation_runs_automation_event_key').on(t.automationId, t.eventId),
    index('automation_runs_automation_created_idx').on(t.automationId, t.createdAt),
  ],
);
