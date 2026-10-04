import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { createdAt, pk, tsz, updatedAt } from './_helpers';
import { integrationProviderEnum, webhookDeliveryStatusEnum } from './enums';
import { users } from './identity';
import { organizations } from './organizations';

/**
 * Third-party integrations (GitHub, Slack, email, generic webhook). Non-secret configuration
 * lives in `config`; credentials are AES-256-GCM encrypted with the server's encryption key
 * (`secret_encrypted`, format v1:<iv>:<tag>:<ciphertext>), never returned by the API.
 */
export const integrations = pgTable(
  'integrations',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    provider: integrationProviderEnum('provider').notNull(),
    name: varchar('name', { length: 120 }).notNull(),
    config: jsonb('config').$type<Record<string, unknown>>().notNull().default({}),
    secretEncrypted: text('secret_encrypted'),
    enabled: boolean('enabled').notNull().default(true),
    lastError: varchar('last_error', { length: 1000 }),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('integrations_org_idx').on(t.organizationId, t.provider)],
);

/** Inbound integration events (e.g. GitHub webhooks), deduplicated by the provider's delivery id. */
export const integrationEvents = pgTable(
  'integration_events',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    integrationId: uuid('integration_id')
      .notNull()
      .references(() => integrations.id, { onDelete: 'cascade' }),
    externalId: varchar('external_id', { length: 255 }).notNull(),
    type: varchar('type', { length: 64 }).notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    processedAt: tsz('processed_at'),
    error: varchar('error', { length: 1000 }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('integration_events_external_key').on(t.integrationId, t.externalId),
    // Event log of one integration, newest first (keyset on the time-ordered UUIDv7 id); the
    // unique key above cannot order it, so every page sorted all of the integration's events.
    index('integration_events_integration_id_idx').on(t.integrationId, t.id),
    // Retention sweep (events older than RETENTION.integrationEventMs).
    index('integration_events_created_idx').on(t.createdAt),
  ],
);

export const webhookEndpoints = pgTable(
  'webhook_endpoints',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    url: varchar('url', { length: 2048 }).notNull(),
    description: varchar('description', { length: 500 }),
    /** Subscribed domain event types; ['*'] means all. */
    events: text('events').array().notNull(),
    /** Signing secret, encrypted at rest (needed in plaintext to compute HMACs). */
    secretEncrypted: text('secret_encrypted').notNull(),
    secretPrefix: varchar('secret_prefix', { length: 16 }).notNull(),
    enabled: boolean('enabled').notNull().default(true),
    disabledReason: varchar('disabled_reason', { length: 255 }),
    consecutiveFailures: integer('consecutive_failures').notNull().default(0),
    createdById: uuid('created_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('webhook_endpoints_org_idx').on(t.organizationId)],
);

/**
 * One row per (endpoint, event): the unique key makes duplicate event delivery idempotent.
 * Attempts are recorded in webhook_delivery_attempts.
 */
export const webhookDeliveries = pgTable(
  'webhook_deliveries',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    endpointId: uuid('endpoint_id')
      .notNull()
      .references(() => webhookEndpoints.id, { onDelete: 'cascade' }),
    eventId: uuid('event_id').notNull(),
    eventType: varchar('event_type', { length: 64 }).notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    status: webhookDeliveryStatusEnum('status').notNull().default('pending'),
    attemptCount: integer('attempt_count').notNull().default(0),
    nextAttemptAt: tsz('next_attempt_at'),
    lastAttemptAt: tsz('last_attempt_at'),
    lastResponseStatus: integer('last_response_status'),
    lastError: varchar('last_error', { length: 1000 }),
    /**
     * Lease of the attempt in flight: set when a worker claims the delivery, cleared when the
     * outcome is recorded. The HTTP request runs outside any transaction (no row lock or pooled
     * connection is held while waiting on the receiver); others skip the delivery until the
     * lease ends, and an expired lease (crashed worker) lets the next attempt proceed.
     */
    lockedUntil: tsz('locked_until'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('webhook_deliveries_endpoint_event_key').on(t.endpointId, t.eventId),
    // Delivery log of an endpoint, newest first (keyset on the time-ordered UUIDv7 id) and the
    // ON DELETE CASCADE from endpoints. Replaces (endpoint_id, created_at), which could not
    // order the list by id, so every page sorted all of the endpoint's deliveries.
    index('webhook_deliveries_endpoint_id_idx').on(t.endpointId, t.id),
    // Retry sweeper: due deliveries only.
    index('webhook_deliveries_due_idx')
      .on(t.nextAttemptAt)
      .where(sql`${t.status} IN ('pending', 'retrying')`),
    // Retention sweep by age (attempts cascade); the endpoint-led index cannot serve it.
    index('webhook_deliveries_created_idx').on(t.createdAt),
  ],
);

export const webhookDeliveryAttempts = pgTable(
  'webhook_delivery_attempts',
  {
    id: pk(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    deliveryId: uuid('delivery_id')
      .notNull()
      .references(() => webhookDeliveries.id, { onDelete: 'cascade' }),
    attemptNumber: integer('attempt_number').notNull(),
    /** Request headers excluding the signature value. */
    requestHeaders: jsonb('request_headers').$type<Record<string, string>>().notNull().default({}),
    responseStatus: integer('response_status'),
    /** First 2 KB of the response body with secrets/tokens redacted. */
    responseBodyExcerpt: text('response_body_excerpt'),
    responseHeaders: jsonb('response_headers').$type<Record<string, string>>(),
    error: varchar('error', { length: 1000 }),
    durationMs: integer('duration_ms'),
    manual: boolean('manual').notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index('webhook_delivery_attempts_delivery_idx').on(t.deliveryId, t.attemptNumber)],
);
