/**
 * API contracts for the webhooks module (request/response zod schemas + inferred types).
 * Conventions: see contracts/common.ts and docs/architecture.md#api-conventions.
 *
 * Outgoing webhooks: organization admins register endpoints subscribed to domain event types.
 * Each delivery is a POST with a JSON body `{ id, type, createdAt, organizationId, data }`
 * signed with the endpoint's `whsec_` secret (header `Nexus-Signature: t=<unix>,v1=<hex>`).
 */
import { z } from 'zod';
import { DOMAIN_EVENT_TYPES, LIMITS, WEBHOOK_DELIVERY_STATUSES } from '../domain/constants';
import {
  csv,
  isoDateTime,
  lineText,
  paginationQuery,
  urlSchema,
  userSummarySchema,
  uuidSchema,
} from './common';

export const WEBHOOK_WILDCARD = '*';

/** Subscribed event types: specific DOMAIN_EVENT_TYPES, or exactly ['*'] for every event. */
export const webhookEventsSchema = z
  .array(z.union([z.literal(WEBHOOK_WILDCARD), z.enum(DOMAIN_EVENT_TYPES)]))
  .min(1, 'Subscribe to at least one event type')
  .max(LIMITS.webhookEventsMax)
  .refine(
    (events) => !events.includes(WEBHOOK_WILDCARD) || events.length === 1,
    "'*' subscribes to every event and cannot be combined with other event types",
  )
  .transform((events) => [...new Set(events)]);

export const webhookDescriptionSchema = lineText(500, 0).nullable();

export const createWebhookBody = z
  .object({
    url: urlSchema,
    events: webhookEventsSchema,
    description: webhookDescriptionSchema.optional(),
    enabled: z.boolean().default(true),
  })
  .strict();
export type CreateWebhookInput = z.infer<typeof createWebhookBody>;

export const updateWebhookBody = z
  .object({
    url: urlSchema.optional(),
    events: webhookEventsSchema.optional(),
    description: webhookDescriptionSchema.optional(),
    /** Re-enabling an endpoint (also one disabled automatically) resets its failure counter. */
    enabled: z.boolean().optional(),
  })
  .strict()
  .refine((b) => Object.values(b).some((v) => v !== undefined), 'Nothing to update');
export type UpdateWebhookInput = z.infer<typeof updateWebhookBody>;

export const webhookParams = z.object({ orgId: uuidSchema, webhookId: uuidSchema });
export const webhookDeliveryParams = z.object({
  orgId: uuidSchema,
  webhookId: uuidSchema,
  deliveryId: uuidSchema,
});

export const listWebhooksQuery = paginationQuery;

export const listWebhookDeliveriesQuery = paginationQuery.extend({
  /** Filter by one or more statuses, e.g. `?status=retrying,dead`. */
  status: csv(z.enum(WEBHOOK_DELIVERY_STATUSES), WEBHOOK_DELIVERY_STATUSES.length).optional(),
});

export const webhookEndpointSchema = z.object({
  id: z.uuid(),
  url: z.string(),
  description: z.string().nullable(),
  events: z.array(z.string()),
  enabled: z.boolean(),
  /** Why the endpoint was disabled (set when disabled automatically after repeated failures). */
  disabledReason: z.string().nullable(),
  /**
   * Failed delivery attempts in a row (automatic retries, redeliveries and test events all
   * count); reset by any successful attempt or by enabling the endpoint again.
   */
  consecutiveFailures: z.number().int(),
  /** First characters of the signing secret, to tell secrets apart after rotation. */
  secretPrefix: z.string(),
  createdBy: userSummarySchema.nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type WebhookEndpoint = z.infer<typeof webhookEndpointSchema>;

/** Create / rotate-secret response: the only time the signing secret is returned. */
export const webhookEndpointWithSecretSchema = webhookEndpointSchema.extend({
  secret: z.string().startsWith('whsec_'),
});
export type WebhookEndpointWithSecret = z.infer<typeof webhookEndpointWithSecretSchema>;

export const webhookDeliveryStatusSchema = z.enum(WEBHOOK_DELIVERY_STATUSES);

export const webhookDeliverySchema = z.object({
  id: z.uuid(),
  endpointId: z.uuid(),
  eventId: z.uuid(),
  /** A DOMAIN_EVENT_TYPES value, or 'ping' for test deliveries. */
  eventType: z.string(),
  status: webhookDeliveryStatusSchema,
  attemptCount: z.number().int(),
  nextAttemptAt: isoDateTime.nullable(),
  lastAttemptAt: isoDateTime.nullable(),
  lastResponseStatus: z.number().int().nullable(),
  lastError: z.string().nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type WebhookDelivery = z.infer<typeof webhookDeliverySchema>;

export const webhookDeliveryAttemptSchema = z.object({
  id: z.uuid(),
  attemptNumber: z.number().int(),
  /** Request headers as sent, with the signature value redacted. */
  requestHeaders: z.record(z.string(), z.string()),
  responseStatus: z.number().int().nullable(),
  responseHeaders: z.record(z.string(), z.string()).nullable(),
  /** First 2 KB of the response body with token-shaped strings redacted. */
  responseBodyExcerpt: z.string().nullable(),
  error: z.string().nullable(),
  durationMs: z.number().int().nullable(),
  manual: z.boolean(),
  createdAt: isoDateTime,
});
export type WebhookDeliveryAttempt = z.infer<typeof webhookDeliveryAttemptSchema>;

export const webhookDeliveryDetailSchema = webhookDeliverySchema.extend({
  /** The exact JSON body POSTed to the endpoint. */
  payload: z.record(z.string(), z.unknown()),
  attempts: z.array(webhookDeliveryAttemptSchema),
});
export type WebhookDeliveryDetail = z.infer<typeof webhookDeliveryDetailSchema>;
