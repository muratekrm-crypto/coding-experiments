import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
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

/** Per-action outcome stored on automation_runs (see contracts/automations.ts). */
export interface AutomationActionResultData {
  index: number;
  type: AutomationRule['actions'][number]['type'];
  status: 'succeeded' | 'noop' | 'failed' | 'rolled_back' | 'not_run';
  code: string | null;
  message: string | null;
}

/**
 * Automation rules ("WHEN trigger IF conditions THEN actions"). `team_id` null = org-wide rule;
 * otherwise the rule only sees issues of that team. Counters are maintained by the engine in the
 * same transaction as each run; after AUTOMATION_FAILURE_DISABLE_THRESHOLD consecutive failures
 * the engine disables the rule and records `disabled_reason`.
 */
export const automations = pgTable(
  'automations',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    teamId: uuid('team_id').references(() => teams.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    description: varchar('description', { length: 1000 }),
    enabled: boolean('enabled').notNull().default(true),
    rule: jsonb('rule').$type<AutomationRule>().notNull(),
    /** Executed runs (succeeded + failed). */
    runCount: integer('run_count').notNull().default(0),
    failureCount: integer('failure_count').notNull().default(0),
    consecutiveFailures: integer('consecutive_failures').notNull().default(0),
    disabledReason: varchar('disabled_reason', { length: 300 }),
    /** Optimistic concurrency for concurrent edits of the same rule. */
    version: integer('version').notNull().default(1),
    lastRunAt: tsz('last_run_at'),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // The engine loads the enabled rules of an event's organization (one query per event).
    index('automations_org_idx').on(t.organizationId, t.enabled),
    // Team filter in listings and the ON DELETE CASCADE from teams.
    index('automations_team_idx')
      .on(t.teamId)
      .where(sql`${t.teamId} IS NOT NULL`),
    check(
      'automations_counters_nonneg',
      sql`${t.runCount} >= 0 AND ${t.failureCount} >= 0 AND ${t.consecutiveFailures} >= 0`,
    ),
  ],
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
    /** Trigger event type (issue.created / issue.updated / comment.created). */
    eventType: varchar('event_type', { length: 64 }).notNull(),
    entityId: uuid('entity_id'),
    status: automationRunStatusEnum('status').notNull(),
    reason: varchar('reason', { length: 64 }),
    depth: integer('depth').notNull().default(0),
    actionsResult: jsonb('actions_result')
      .$type<AutomationActionResultData[]>()
      .notNull()
      .default([]),
    error: varchar('error', { length: 1000 }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('automation_runs_automation_event_key').on(t.automationId, t.eventId),
    // Run history, newest first: keyset on the (time-ordered UUIDv7) id within one automation.
    index('automation_runs_automation_id_idx').on(t.automationId, t.id),
    // Retention sweep (runs older than RETENTION.automationRunMs).
    index('automation_runs_created_idx').on(t.createdAt),
  ],
);
