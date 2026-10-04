import { sql } from 'drizzle-orm';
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
import { createdAt, pk, tsz, updatedAt } from './_helpers';
import { actorTypeEnum } from './enums';
import { users } from './identity';
import { organizations } from './organizations';
import { projects } from './projects';
import { teams } from './teams';

export interface EventActor {
  type: 'user' | 'system' | 'automation' | 'api_key' | 'integration';
  id: string | null;
}

/**
 * Transactional outbox. Domain events are inserted in the same transaction as the state change
 * they describe; the dispatcher (worker) moves them onto queues (webhooks, automations,
 * notifications). The event id doubles as the idempotency key for every consumer.
 */
export const outboxEvents = pgTable(
  'outbox_events',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 64 }).notNull(),
    aggregateType: varchar('aggregate_type', { length: 32 }).notNull(),
    aggregateId: uuid('aggregate_id').notNull(),
    actor: jsonb('actor').$type<EventActor>().notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    /** Automation causal chain (recursion guard). */
    causation: jsonb('causation').$type<{ depth: number; automationIds: string[] }>(),
    attempts: integer('attempts').notNull().default(0),
    dispatchedAt: tsz('dispatched_at'),
    lastError: varchar('last_error', { length: 1000 }),
    createdAt: createdAt(),
  },
  (t) => [
    // Dispatcher scans undispatched events in creation order.
    index('outbox_events_pending_idx')
      .on(t.createdAt)
      .where(sql`${t.dispatchedAt} IS NULL`),
    index('outbox_events_dispatched_idx')
      .on(t.dispatchedAt)
      .where(sql`${t.dispatchedAt} IS NOT NULL`),
  ],
);

/**
 * Append-only activity history for user-facing timelines (issue history, project activity).
 * UPDATE is blocked by a trigger (see migrations); rows are only deleted by tenant purge.
 */
export const activities = pgTable(
  'activities',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    actorType: actorTypeEnum('actor_type').notNull(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    entityType: varchar('entity_type', { length: 32 }).notNull(),
    entityId: uuid('entity_id').notNull(),
    /** Secondary scope for aggregated feeds (e.g. project activity includes its issues). */
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'set null' }),
    teamId: uuid('team_id').references(() => teams.id, { onDelete: 'set null' }),
    action: varchar('action', { length: 64 }).notNull(),
    /** { field: { from, to } } with display-safe values only. */
    changes: jsonb('changes')
      .$type<Record<string, { from: unknown; to: unknown }>>()
      .notNull()
      .default({}),
    createdAt: createdAt(),
  },
  (t) => [
    index('activities_entity_idx').on(t.entityType, t.entityId, t.createdAt),
    index('activities_project_idx')
      .on(t.projectId, t.createdAt)
      .where(sql`${t.projectId} IS NOT NULL`),
    index('activities_org_created_idx').on(t.organizationId, t.createdAt),
    // ON DELETE SET NULL from teams: without it every deleted team (organization purge) scanned
    // the whole activities table, i.e. one full scan per team of the purged org.
    index('activities_team_idx')
      .on(t.teamId)
      .where(sql`${t.teamId} IS NOT NULL`),
  ],
);

/**
 * Security audit log (authentication, permission changes, keys, webhooks, settings).
 * Append-only (UPDATE blocked by trigger). organization_id is NULL for account-level events.
 */
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: pk(),
    organizationId: uuid('organization_id').references(() => organizations.id, {
      onDelete: 'cascade',
    }),
    actorType: actorTypeEnum('actor_type').notNull(),
    actorUserId: uuid('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    action: varchar('action', { length: 64 }).notNull(),
    targetType: varchar('target_type', { length: 32 }),
    targetId: uuid('target_id'),
    /** Sanitized metadata (secrets redacted by the writer). */
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    ipAddress: varchar('ip_address', { length: 64 }),
    userAgent: varchar('user_agent', { length: 512 }),
    requestId: varchar('request_id', { length: 64 }),
    createdAt: createdAt(),
  },
  (t) => [
    index('audit_logs_org_created_idx').on(t.organizationId, t.createdAt),
    index('audit_logs_actor_created_idx').on(t.actorUserId, t.createdAt),
    index('audit_logs_action_idx').on(t.organizationId, t.action, t.createdAt),
  ],
);

/** Durable dead-letter records for jobs that exhausted their retries. */
export const jobFailures = pgTable(
  'job_failures',
  {
    id: pk(),
    queue: varchar('queue', { length: 64 }).notNull(),
    jobName: varchar('job_name', { length: 64 }).notNull(),
    jobId: varchar('job_id', { length: 255 }),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    error: varchar('error', { length: 2000 }).notNull(),
    attempts: integer('attempts').notNull(),
    failedAt: tsz('failed_at').notNull().defaultNow(),
    resolvedAt: tsz('resolved_at'),
  },
  (t) => [
    index('job_failures_unresolved_idx')
      .on(t.failedAt)
      .where(sql`${t.resolvedAt} IS NULL`),
  ],
);

/** Idempotency-Key support for non-idempotent POSTs (24h window). */
export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    id: pk(),
    /** user id or api key id */
    scope: varchar('scope', { length: 64 }).notNull(),
    key: varchar('key', { length: 128 }).notNull(),
    requestHash: varchar('request_hash', { length: 64 }).notNull(),
    responseStatus: integer('response_status'),
    responseBody: jsonb('response_body'),
    createdAt: createdAt(),
    expiresAt: tsz('expires_at').notNull(),
  },
  (t) => [
    uniqueIndex('idempotency_keys_scope_key').on(t.scope, t.key),
    index('idempotency_keys_expires_idx').on(t.expiresAt),
  ],
);

export const recentSearches = pgTable(
  'recent_searches',
  {
    id: pk(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    query: varchar('query', { length: 200 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('recent_searches_user_org_query_key').on(t.userId, t.organizationId, t.query),
    index('recent_searches_user_org_idx').on(t.userId, t.organizationId, t.createdAt),
  ],
);

export const savedViews = pgTable(
  'saved_views',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    teamId: uuid('team_id').references(() => teams.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    /** Filters, grouping, sort, visible columns, layout (list / board). */
    config: jsonb('config').$type<Record<string, unknown>>().notNull(),
    shared: boolean('shared').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('saved_views_org_owner_idx').on(t.organizationId, t.ownerId)],
);

export interface DashboardWidget {
  id: string;
  type: string;
  title?: string;
  config: Record<string, unknown>;
  layout: { x: number; y: number; w: number; h: number };
}

export const dashboards = pgTable(
  'dashboards',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    description: varchar('description', { length: 500 }),
    widgets: jsonb('widgets').$type<DashboardWidget[]>().notNull().default([]),
    shared: boolean('shared').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('dashboards_org_owner_idx').on(t.organizationId, t.ownerId)],
);
