import { uuidv7, type Prisma } from '@nexus/db';
import { buildPage, WEBHOOK_EVENT_TYPES, type Page, type WebhookEventType } from '@nexus/shared';
import type { WebhookDeliveryDto, WebhookDto } from '@nexus/shared/schemas';
import { assertCan } from '../authz.js';
import type { OrgContext } from '../context.js';
import type { CoreDeps } from '../deps.js';
import { NotFoundError, ValidationError } from '../errors.js';
import { transact, type OutboxEvent } from '../events.js';
import { beforeCreatedAt, readCursor } from '../pagination.js';
import { asJson, iso, isoOrNull, issueSummary, ISSUE_SUMMARY_SELECT } from '../presenters.js';
import { jobId, QUEUE_NAMES } from '../queues.js';
import { enforceRateLimit, RATE_LIMITS } from '../rate-limit.js';
import {
  deliverHttp,
  nextRetryDelayMs,
  redactSecrets,
  type DeliveryResult,
} from '../webhooks/delivery.js';
import { generateWebhookSecret, webhookHeaders } from '../webhooks/signing.js';
import { checkUrlShape, UnsafeUrlError, type UrlPolicy } from '../webhooks/ssrf.js';
import { audit } from './audit.js';

/*
 * Outgoing webhooks (Standard Webhooks format: webhook-id / webhook-timestamp /
 * webhook-signature, HMAC-SHA256 with a per-endpoint `whsec_` secret).
 *
 * Delivery guarantees: at-least-once. One delivery row per (endpoint, event) — enforced
 * by a unique index — so reprocessing an event never double-sends; the event id doubles
 * as the `webhook-id` header so receivers can de-duplicate retries. Failed attempts are
 * retried with exponential backoff and jitter; deliveries that exhaust their attempts
 * (or fail permanently) are dead-lettered and can be retried manually. An endpoint that
 * keeps failing is disabled automatically so it stops consuming resources.
 */

const AUTO_DISABLE_AFTER_DEAD = 15;

function urlPolicy(deps: CoreDeps): UrlPolicy {
  return {
    allowPrivateNetworks: deps.config.webhooks.allowPrivateNetworks,
    requireHttps: !deps.config.webhooks.allowPrivateNetworks,
  };
}

function assertUrlAllowed(deps: CoreDeps, url: string): void {
  try {
    checkUrlShape(url, urlPolicy(deps));
  } catch (err) {
    if (err instanceof UnsafeUrlError) throw ValidationError.field('url', err.message);
    throw err;
  }
}

const ENDPOINT_SELECT = {
  id: true,
  url: true,
  description: true,
  events: true,
  enabled: true,
  disabledReason: true,
  consecutiveFailures: true,
  secretPrefix: true,
  createdAt: true,
  updatedAt: true,
  lastDeliveryAt: true,
} as const;

type EndpointRow = Prisma.WebhookEndpointGetPayload<{ select: typeof ENDPOINT_SELECT }>;

function endpointDto(e: EndpointRow): WebhookDto {
  return {
    id: e.id,
    url: e.url,
    description: e.description,
    events: e.events.filter((t): t is WebhookEventType =>
      (WEBHOOK_EVENT_TYPES as readonly string[]).includes(t),
    ),
    enabled: e.enabled,
    disabledReason: e.disabledReason,
    consecutiveFailures: e.consecutiveFailures,
    secretPrefix: e.secretPrefix,
    createdAt: iso(e.createdAt),
    updatedAt: iso(e.updatedAt),
    lastDeliveryAt: isoOrNull(e.lastDeliveryAt),
  };
}

function newSecret(deps: CoreDeps): { secret: string; encrypted: string; prefix: string } {
  const secret = generateWebhookSecret();
  return { secret, encrypted: deps.encryptor.encrypt(secret), prefix: secret.slice(0, 12) };
}

export async function listWebhooks(deps: CoreDeps, ctx: OrgContext): Promise<WebhookDto[]> {
  assertCan(ctx.principal, 'read', { kind: 'webhook' }, 'Webhook');
  const rows = await deps.db.webhookEndpoint.findMany({
    where: { organizationId: ctx.orgId, deletedAt: null },
    orderBy: { createdAt: 'asc' },
    select: ENDPOINT_SELECT,
  });
  return rows.map(endpointDto);
}

async function loadEndpoint(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  action: 'read' | 'update' | 'delete',
): Promise<EndpointRow> {
  assertCan(ctx.principal, action, { kind: 'webhook' }, 'Webhook');
  const row = await deps.db.webhookEndpoint.findFirst({
    where: { id, organizationId: ctx.orgId, deletedAt: null },
    select: ENDPOINT_SELECT,
  });
  if (!row) throw new NotFoundError('Webhook');
  return row;
}

export async function getWebhook(deps: CoreDeps, ctx: OrgContext, id: string): Promise<WebhookDto> {
  return endpointDto(await loadEndpoint(deps, ctx, id, 'read'));
}

export async function createWebhook(
  deps: CoreDeps,
  ctx: OrgContext,
  input: {
    url: string;
    description?: string | undefined;
    events: WebhookEventType[];
    enabled: boolean;
  },
): Promise<WebhookDto & { secret: string }> {
  assertCan(ctx.principal, 'create', { kind: 'webhook' }, 'Webhook');
  assertUrlAllowed(deps, input.url);
  const count = await deps.db.webhookEndpoint.count({
    where: { organizationId: ctx.orgId, deletedAt: null },
  });
  if (count >= 25)
    throw ValidationError.field('url', 'An organization can have at most 25 webhook endpoints');
  const s = newSecret(deps);
  const row = await transact(deps.db, async (tx) => {
    const created = await tx.webhookEndpoint.create({
      data: {
        organizationId: ctx.orgId,
        url: input.url,
        description: input.description ?? null,
        events: [...new Set(input.events)],
        enabled: input.enabled,
        secretEncrypted: s.encrypted,
        secretPrefix: s.prefix,
        createdById: ctx.principal.userId,
      },
      select: ENDPOINT_SELECT,
    });
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'webhook.created',
      targetType: 'webhook',
      targetId: created.id,
      metadata: { url: input.url, events: input.events },
    });
    return created;
  });
  return { ...endpointDto(row), secret: s.secret };
}

export async function updateWebhook(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  input: {
    url?: string | undefined;
    description?: string | null | undefined;
    events?: WebhookEventType[] | undefined;
    enabled?: boolean | undefined;
  },
): Promise<WebhookDto> {
  const current = await loadEndpoint(deps, ctx, id, 'update');
  if (input.url !== undefined) assertUrlAllowed(deps, input.url);
  const reenabling = input.enabled === true && !current.enabled;
  const row = await transact(deps.db, async (tx) => {
    const updated = await tx.webhookEndpoint.update({
      where: { id },
      data: {
        ...(input.url !== undefined ? { url: input.url } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.events !== undefined ? { events: [...new Set(input.events)] } : {}),
        ...(input.enabled !== undefined ? { enabled: input.enabled } : {}),
        ...(reenabling ? { disabledReason: null, consecutiveFailures: 0 } : {}),
      },
      select: ENDPOINT_SELECT,
    });
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'webhook.updated',
      targetType: 'webhook',
      targetId: id,
      metadata: { fields: Object.keys(input) },
    });
    return updated;
  });
  return endpointDto(row);
}

export async function rotateWebhookSecret(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<WebhookDto & { secret: string }> {
  await loadEndpoint(deps, ctx, id, 'update');
  const s = newSecret(deps);
  const row = await transact(deps.db, async (tx) => {
    const updated = await tx.webhookEndpoint.update({
      where: { id },
      data: { secretEncrypted: s.encrypted, secretPrefix: s.prefix },
      select: ENDPOINT_SELECT,
    });
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'webhook.secret_rotated',
      targetType: 'webhook',
      targetId: id,
    });
    return updated;
  });
  return { ...endpointDto(row), secret: s.secret };
}

export async function deleteWebhook(deps: CoreDeps, ctx: OrgContext, id: string): Promise<void> {
  await loadEndpoint(deps, ctx, id, 'delete');
  await transact(deps.db, async (tx) => {
    await tx.webhookEndpoint.update({
      where: { id },
      data: { deletedAt: deps.now(), enabled: false },
    });
    // Pending retries stop: the endpoint no longer exists for delivery purposes.
    await tx.webhookDelivery.updateMany({
      where: { endpointId: id, nextAttemptAt: { not: null } },
      data: { status: 'DEAD', nextAttemptAt: null, error: 'Endpoint deleted' },
    });
    await audit(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      action: 'webhook.deleted',
      targetType: 'webhook',
      targetId: id,
    });
  });
}

// ---------------------------------------------------------------------------
// Deliveries
// ---------------------------------------------------------------------------

const DELIVERY_SELECT = {
  id: true,
  endpointId: true,
  eventId: true,
  eventType: true,
  status: true,
  attemptCount: true,
  nextAttemptAt: true,
  lastAttemptAt: true,
  responseStatus: true,
  durationMs: true,
  error: true,
  createdAt: true,
} as const;

type DeliveryRow = Prisma.WebhookDeliveryGetPayload<{ select: typeof DELIVERY_SELECT }>;

function deliveryDto(d: DeliveryRow): WebhookDeliveryDto {
  return {
    id: d.id,
    endpointId: d.endpointId,
    eventId: d.eventId,
    eventType: d.eventType,
    status: d.status,
    attemptCount: d.attemptCount,
    nextAttemptAt: isoOrNull(d.nextAttemptAt),
    lastAttemptAt: isoOrNull(d.lastAttemptAt),
    responseStatus: d.responseStatus,
    durationMs: d.durationMs,
    error: d.error,
    createdAt: iso(d.createdAt),
  };
}

export async function listDeliveries(
  deps: CoreDeps,
  ctx: OrgContext,
  endpointId: string,
  q: {
    status?: 'PENDING' | 'SUCCEEDED' | 'RETRYING' | 'DEAD' | undefined;
    limit: number;
    cursor?: string | undefined;
  },
): Promise<Page<WebhookDeliveryDto>> {
  await loadEndpoint(deps, ctx, endpointId, 'read');
  const cursor = readCursor(q.cursor, 2);
  const rows = await deps.db.webhookDelivery.findMany({
    where: {
      endpointId,
      organizationId: ctx.orgId,
      ...(q.status ? { status: q.status } : {}),
      ...(beforeCreatedAt(cursor) as Prisma.WebhookDeliveryWhereInput),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: q.limit + 1,
    select: DELIVERY_SELECT,
  });
  const page = buildPage(rows, q.limit, (r) => [iso(r.createdAt), r.id]);
  return { data: page.data.map(deliveryDto), pageInfo: page.pageInfo };
}

export async function getDelivery(
  deps: CoreDeps,
  ctx: OrgContext,
  endpointId: string,
  deliveryId: string,
) {
  await loadEndpoint(deps, ctx, endpointId, 'read');
  const row = await deps.db.webhookDelivery.findFirst({
    where: { id: deliveryId, endpointId, organizationId: ctx.orgId },
    select: {
      ...DELIVERY_SELECT,
      payload: true,
      attempts: {
        orderBy: { attempt: 'asc' },
        select: {
          attempt: true,
          responseStatus: true,
          responseBody: true,
          durationMs: true,
          error: true,
          createdAt: true,
        },
      },
    },
  });
  if (!row) throw new NotFoundError('Delivery');
  return {
    ...deliveryDto(row),
    payload: row.payload,
    attempts: row.attempts.map((a) => ({
      attempt: a.attempt,
      responseStatus: a.responseStatus,
      responseBody: a.responseBody,
      durationMs: a.durationMs,
      error: a.error,
      createdAt: iso(a.createdAt),
    })),
  };
}

/** Manually re-queues a dead (or any finished) delivery for another round of attempts. */
export async function retryDelivery(
  deps: CoreDeps,
  ctx: OrgContext,
  endpointId: string,
  deliveryId: string,
): Promise<WebhookDeliveryDto> {
  const endpoint = await loadEndpoint(deps, ctx, endpointId, 'update');
  if (!endpoint.enabled)
    throw ValidationError.field('endpointId', 'Enable the endpoint before retrying deliveries');
  const res = await deps.db.webhookDelivery.updateMany({
    where: {
      id: deliveryId,
      endpointId,
      organizationId: ctx.orgId,
      status: { in: ['DEAD', 'SUCCEEDED'] },
    },
    data: { status: 'PENDING', attemptCount: 0, nextAttemptAt: deps.now(), error: null },
  });
  if (res.count === 0) {
    const exists = await deps.db.webhookDelivery.count({
      where: { id: deliveryId, endpointId, organizationId: ctx.orgId },
    });
    if (exists === 0) throw new NotFoundError('Delivery');
  } else {
    await enqueueDelivery(deps, deliveryId, 0, `manual-${Date.now()}`);
  }
  const row = await deps.db.webhookDelivery.findUniqueOrThrow({
    where: { id: deliveryId },
    select: DELIVERY_SELECT,
  });
  return deliveryDto(row);
}

/**
 * HTTP failures are retried by executeDelivery itself (one job per attempt, with the
 * webhook backoff schedule); the job's own retries only cover infrastructure errors.
 */
async function enqueueDelivery(
  deps: CoreDeps,
  deliveryId: string,
  delayMs: number,
  round: string,
  revive = false,
): Promise<void> {
  await deps.queues.enqueue(
    QUEUE_NAMES.webhooks,
    'deliver',
    { kind: 'deliver', deliveryId },
    {
      jobId: jobId('delivery', deliveryId, round),
      delay: delayMs,
      attempts: 3,
      backoff: { type: 'exponential', delay: 5_000 },
      revive,
    },
  );
}

/** Sends a synthetic `webhook.test` event immediately and returns the outcome. */
export async function testWebhook(deps: CoreDeps, ctx: OrgContext, endpointId: string) {
  await loadEndpoint(deps, ctx, endpointId, 'update');
  await enforceRateLimit(deps.rateLimiter, RATE_LIMITS.webhookTest, ctx.orgId);
  const eventId = uuidv7();
  const now = deps.now();
  const payload = {
    id: eventId,
    type: 'webhook.test',
    createdAt: iso(now),
    organizationId: ctx.orgId,
    data: { message: 'This is a test event from NEXUS.' },
  };
  const delivery = await deps.db.webhookDelivery.create({
    data: {
      organizationId: ctx.orgId,
      endpointId,
      eventId,
      eventType: 'webhook.test',
      payload: asJson(payload),
      status: 'PENDING',
      nextAttemptAt: now,
    },
    select: { id: true },
  });
  // Test sends are single-shot: no retries.
  await executeDelivery(deps, delivery.id, { retry: false });
  return getDelivery(deps, ctx, endpointId, delivery.id);
}

// ---------------------------------------------------------------------------
// Worker side
// ---------------------------------------------------------------------------

const WEBHOOK_TYPES: ReadonlySet<string> = new Set(WEBHOOK_EVENT_TYPES);

/**
 * Builds the receiver-facing payload. Resource snapshots are taken at fan-out time so
 * every endpoint receives the same data and retries resend identical bodies.
 * Returns null for events that must not leave the organization (e.g. private chat).
 */
export async function buildWebhookPayload(
  deps: CoreDeps,
  event: OutboxEvent,
): Promise<Record<string, unknown> | null> {
  const p = event.payload;
  let data: Record<string, unknown>;
  switch (event.type) {
    case 'issue.created':
    case 'issue.updated': {
      const row = await deps.db.issue.findFirst({
        where: { id: event.entityId, organizationId: event.organizationId },
        select: ISSUE_SUMMARY_SELECT,
      });
      data = {
        issue: row ? issueSummary(row) : (p['issue'] ?? null),
        ...(event.type === 'issue.updated' ? { changes: p['changes'] ?? {} } : {}),
      };
      break;
    }
    case 'issue.deleted':
      data = { issueId: event.entityId, teamId: p['teamId'] ?? null };
      break;
    case 'comment.created':
    case 'comment.updated':
    case 'comment.deleted':
      data = {
        commentId: event.entityId,
        targetType: p['targetType'] ?? null,
        targetId: p['targetId'] ?? null,
        ...(event.type === 'comment.deleted' ? {} : { excerpt: p['excerpt'] ?? '' }),
      };
      break;
    case 'project.created':
    case 'project.updated':
    case 'project.deleted': {
      const project =
        event.type === 'project.deleted'
          ? null
          : await deps.db.project.findFirst({
              where: { id: event.entityId, organizationId: event.organizationId },
              select: {
                id: true,
                name: true,
                status: true,
                health: true,
                leadId: true,
                targetDate: true,
                updatedAt: true,
              },
            });
      data = project
        ? {
            project: {
              ...project,
              targetDate: project.targetDate ? iso(project.targetDate).slice(0, 10) : null,
              updatedAt: iso(project.updatedAt),
            },
          }
        : { projectId: event.entityId };
      break;
    }
    case 'document.created':
    case 'document.updated':
      data = { documentId: event.entityId, title: p['title'] ?? null };
      break;
    case 'member.added':
    case 'member.removed':
      data = { userId: p['userId'] ?? event.entityId, role: p['role'] ?? null };
      break;
    case 'message.created':
      // Only public channels: webhook receivers must not see private conversations.
      if (p['channelType'] !== 'PUBLIC') return null;
      data = {
        messageId: event.entityId,
        channelId: p['channelId'] ?? null,
        channelName: p['channelName'] ?? null,
        excerpt: p['excerpt'] ?? '',
        parentId: p['parentId'] ?? null,
      };
      break;
    default:
      return null;
  }
  return {
    id: event.id,
    type: event.type,
    createdAt: iso(event.createdAt),
    organizationId: event.organizationId,
    actor: { type: event.actorType, id: event.actorId },
    data,
  };
}

/** Creates one delivery per subscribed, enabled endpoint and enqueues them. Idempotent. */
export async function createDeliveriesForEvent(
  deps: CoreDeps,
  event: OutboxEvent,
): Promise<number> {
  if (!WEBHOOK_TYPES.has(event.type)) return 0;
  const endpoints = await deps.db.webhookEndpoint.findMany({
    where: {
      organizationId: event.organizationId,
      enabled: true,
      deletedAt: null,
      events: { has: event.type },
    },
    select: { id: true },
  });
  if (endpoints.length === 0) return 0;
  const payload = await buildWebhookPayload(deps, event);
  if (!payload) return 0;
  const now = deps.now();
  const created = await deps.db.webhookDelivery.createManyAndReturn({
    data: endpoints.map((e) => ({
      organizationId: event.organizationId,
      endpointId: e.id,
      eventId: event.id,
      eventType: event.type,
      payload: asJson(payload),
      status: 'PENDING' as const,
      nextAttemptAt: now,
    })),
    skipDuplicates: true,
    select: { id: true },
  });
  for (const d of created) await enqueueDelivery(deps, d.id, 0, 'a1');
  return created.length;
}

/**
 * Performs one delivery attempt. Safe to call concurrently for the same delivery: the
 * attempt slot is claimed atomically (status/attempt guard), so only one caller sends.
 */
export async function executeDelivery(
  deps: CoreDeps,
  deliveryId: string,
  options: { retry?: boolean } = {},
): Promise<DeliveryResult | null> {
  const retry = options.retry ?? true;
  const delivery = await deps.db.webhookDelivery.findUnique({
    where: { id: deliveryId },
    select: {
      id: true,
      organizationId: true,
      eventId: true,
      status: true,
      attemptCount: true,
      payload: true,
      endpoint: {
        select: { id: true, url: true, enabled: true, deletedAt: true, secretEncrypted: true },
      },
    },
  });
  if (!delivery || delivery.status === 'SUCCEEDED' || delivery.status === 'DEAD') return null;
  const now = deps.now();
  if (!delivery.endpoint.enabled || delivery.endpoint.deletedAt) {
    await deps.db.webhookDelivery.update({
      where: { id: deliveryId },
      data: { status: 'DEAD', nextAttemptAt: null, error: 'Endpoint disabled' },
    });
    return null;
  }
  // Claim this attempt: a concurrent executor for the same delivery sees count 0 and stops.
  const attempt = delivery.attemptCount + 1;
  const claimed = await deps.db.webhookDelivery.updateMany({
    where: {
      id: deliveryId,
      attemptCount: delivery.attemptCount,
      status: { in: ['PENDING', 'RETRYING'] },
    },
    data: { attemptCount: attempt, lastAttemptAt: now },
  });
  if (claimed.count === 0) return null;

  const body = JSON.stringify(delivery.payload);
  const secret = deps.encryptor.decrypt(delivery.endpoint.secretEncrypted);
  const headers: Record<string, string> = {
    ...webhookHeaders(secret, delivery.eventId, body, Math.floor(now.getTime() / 1000)),
    'content-type': 'application/json',
    'user-agent': 'NEXUS-Webhooks/1.0',
  };
  const result = await deliverHttp({
    url: delivery.endpoint.url,
    body,
    headers,
    timeoutMs: deps.config.webhooks.timeoutMs,
    policy: urlPolicy(deps),
  });
  deps.metrics.increment('webhook_deliveries_total', {
    outcome: result.ok ? 'success' : result.permanent ? 'permanent_failure' : 'failure',
  });

  const { 'webhook-signature': _signature, ...loggedHeaders } = headers;
  const exhausted = attempt >= deps.config.webhooks.maxAttempts;
  const dead = !result.ok && (!retry || result.permanent || exhausted);
  const retryDelay =
    !result.ok && !dead
      ? Math.max(nextRetryDelayMs(attempt), (result.retryAfterSeconds ?? 0) * 1000)
      : 0;
  const nextAttemptAt = result.ok || dead ? null : new Date(now.getTime() + retryDelay);

  await transact(deps.db, async (tx) => {
    await tx.webhookAttempt.create({
      data: {
        organizationId: delivery.organizationId,
        deliveryId,
        attempt,
        requestHeaders: asJson({ ...loggedHeaders, 'webhook-signature': '[REDACTED]' }),
        responseStatus: result.status,
        responseHeaders: result.responseHeaders ? asJson(result.responseHeaders) : undefined,
        responseBody: result.responseBody
          ? redactSecrets(result.responseBody).slice(0, 2048)
          : null,
        durationMs: result.durationMs,
        error: result.error?.slice(0, 1000) ?? null,
      },
    });
    await tx.webhookDelivery.update({
      where: { id: deliveryId },
      data: {
        status: result.ok ? 'SUCCEEDED' : dead ? 'DEAD' : 'RETRYING',
        nextAttemptAt,
        responseStatus: result.status,
        durationMs: result.durationMs,
        error: result.ok ? null : (result.error ?? `HTTP ${result.status ?? '?'}`).slice(0, 1000),
      },
    });
    if (result.ok) {
      await tx.webhookEndpoint.update({
        where: { id: delivery.endpoint.id },
        data: { consecutiveFailures: 0, lastDeliveryAt: now },
      });
    } else if (dead) {
      const ep = await tx.webhookEndpoint.update({
        where: { id: delivery.endpoint.id },
        data: { consecutiveFailures: { increment: 1 } },
        select: { consecutiveFailures: true },
      });
      if (ep.consecutiveFailures >= AUTO_DISABLE_AFTER_DEAD) {
        await tx.webhookEndpoint.update({
          where: { id: delivery.endpoint.id },
          data: {
            enabled: false,
            disabledReason: `Disabled after ${ep.consecutiveFailures} consecutive failed deliveries`,
          },
        });
        await audit(tx, {
          orgId: delivery.organizationId,
          actor: { type: 'SYSTEM', userId: null },
          action: 'webhook.auto_disabled',
          targetType: 'webhook',
          targetId: delivery.endpoint.id,
          metadata: { consecutiveFailures: ep.consecutiveFailures },
        });
      }
    }
  });
  if (nextAttemptAt) await enqueueDelivery(deps, deliveryId, retryDelay, `a${attempt + 1}`);
  return result;
}

/**
 * Safety net for lost queue jobs (e.g. Redis flushed): re-enqueues deliveries whose
 * retry time passed more than `graceMs` ago. Job ids are deterministic per attempt, so
 * a job that does still exist is not duplicated.
 */
export async function sweepDueDeliveries(
  deps: CoreDeps,
  graceMs = 5 * 60_000,
  limit = 500,
): Promise<number> {
  const due = await deps.db.webhookDelivery.findMany({
    where: {
      nextAttemptAt: { lt: new Date(deps.now().getTime() - graceMs) },
      status: { in: ['PENDING', 'RETRYING'] },
    },
    orderBy: { nextAttemptAt: 'asc' },
    take: limit,
    select: { id: true, attemptCount: true },
  });
  for (const d of due) await enqueueDelivery(deps, d.id, 0, `a${d.attemptCount + 1}`, true);
  return due.length;
}
