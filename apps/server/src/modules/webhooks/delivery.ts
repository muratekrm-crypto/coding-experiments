import { and, eq, sql } from 'drizzle-orm';
import {
  isUuid,
  WEBHOOK_AUTO_DISABLE_AFTER_FAILED_ATTEMPTS,
  type WebhookDeliveryStatus,
} from '@nexus/shared';
import { schema } from '@nexus/db';
import type { Env } from '../../config/env';
import { inTransaction, type AppContext } from '../../context';
import { recordAudit } from '../../events/audit';
import { redact, redactString } from '../../lib/redact';
import {
  safeFetch,
  UnsafeUrlError,
  type OutboundUrlPolicy,
  type SafeResponse,
} from '../../lib/ssrf';
import { SIGNATURE_HEADER, signWebhookPayload } from './signature';

/**
 * Outgoing webhook delivery (the `webhooks:deliver` job processor).
 *
 * State machine of a webhook_deliveries row:
 *
 *   pending ──attempt──▶ succeeded
 *      │                    ▲
 *      └─fail─▶ retrying ───┘   (backoff 30s, 2m, 10m, 1h, 6h, 12h with ±10% jitter)
 *                  │
 *                  └─7th failed attempt─▶ dead   (dead letter; manual retry possible)
 *
 *   Test pings that fail end in `failed` (never retried automatically).
 *
 * Concurrency: an attempt claims the delivery with a lease (`locked_until`, taken in a short
 * transaction under FOR UPDATE SKIP LOCKED), sends the request with no transaction open, then
 * records the outcome in a second short transaction fenced on that lease. Two workers (or a
 * worker and a manual retry) therefore never send the same delivery at the same time — the
 * loser skips — while a slow receiver holds neither a row lock nor a pooled connection (the
 * worker runs 20 deliveries concurrently on a pool of DATABASE_POOL_MAX, 10 by default, shared
 * with the outbox dispatcher and every other queue). A worker that dies mid-attempt leaves a
 * lease that simply expires. Durable intent lives in the row (status + next_attempt_at), so a
 * lost delayed job is recovered by `sweepWebhookDeliveries`. Delivery is at-least-once:
 * receivers deduplicate on `Nexus-Event-Id`.
 */

export const WEBHOOK_USER_AGENT = 'Nexus-Webhooks/1.0';
export const PING_EVENT_TYPE = 'ping';
export const DELIVERY_TIMEOUT_MS = 10_000;
export const RESPONSE_EXCERPT_BYTES = 2048;
/** Delay before attempt n+1 after attempt n failed (n = 1…6). */
export const RETRY_SCHEDULE_MS = [
  30_000,
  2 * 60_000,
  10 * 60_000,
  60 * 60_000,
  6 * 60 * 60_000,
  12 * 60 * 60_000,
] as const;
export const MAX_DELIVERY_ATTEMPTS = RETRY_SCHEDULE_MS.length + 1;
/** How long a claimed attempt keeps others away; well above DELIVERY_TIMEOUT_MS. */
export const DELIVERY_LEASE_MS = 60_000;
/** Failed attempts in a row (not deliveries) before the endpoint is disabled; see shared docs. */
export const AUTO_DISABLE_AFTER_FAILURES = WEBHOOK_AUTO_DISABLE_AFTER_FAILED_ATTEMPTS;
const JITTER_RATIO = 0.1;
/** Delayed jobs may fire marginally before next_attempt_at; tolerate that much. */
const DUE_SLACK_MS = 2_000;

/** Response headers worth keeping for debugging; everything else is dropped. */
const RESPONSE_HEADER_ALLOWLIST = new Set([
  'content-type',
  'content-length',
  'date',
  'server',
  'retry-after',
  'location',
  'x-request-id',
]);

/**
 * Backoff before the next attempt after `attemptNumber` failed, with ±10% jitter so retries of
 * a burst of failures do not hit the receiver in lockstep. Null when no attempt is left.
 */
export function retryDelayMs(
  attemptNumber: number,
  random: () => number = Math.random,
): number | null {
  if (!Number.isInteger(attemptNumber) || attemptNumber < 1) return null;
  if (attemptNumber >= MAX_DELIVERY_ATTEMPTS) return null;
  const base = RETRY_SCHEDULE_MS[attemptNumber - 1]!;
  const jitter = (random() * 2 - 1) * JITTER_RATIO;
  return Math.round(base * (1 + jitter));
}

/** Deterministic job id: BullMQ ignores a second enqueue of the same attempt. */
export function deliveryJobId(deliveryId: string, attemptNumber: number): string {
  return `webhook-${deliveryId}-${attemptNumber}`;
}

/** SSRF policy for server-initiated requests (private targets only in dev/test). */
export function outboundPolicy(env: Pick<Env, 'WEBHOOKS_ALLOW_PRIVATE_URLS'>): OutboundUrlPolicy {
  const allowPrivate = env.WEBHOOKS_ALLOW_PRIVATE_URLS;
  return { allowPrivate, allowHttp: allowPrivate };
}

export interface WebhookBody {
  id: string;
  type: string;
  createdAt: string;
  organizationId: string;
  data: Record<string, unknown>;
}

export function buildWebhookBody(event: {
  id: string;
  type: string;
  createdAt: Date;
  organizationId: string;
  data: Record<string, unknown>;
}): WebhookBody {
  return {
    id: event.id,
    type: event.type,
    createdAt: event.createdAt.toISOString(),
    organizationId: event.organizationId,
    data: event.data,
  };
}

export function buildDeliveryHeaders(input: {
  secret: string;
  rawBody: string;
  eventId: string;
  eventType: string;
  deliveryId: string;
  attempt: number;
  timestamp: number;
}): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'User-Agent': WEBHOOK_USER_AGENT,
    [SIGNATURE_HEADER]: signWebhookPayload(input.secret, input.rawBody, {
      timestamp: input.timestamp,
    }),
    'Nexus-Event-Id': input.eventId,
    'Nexus-Event-Type': input.eventType,
    'Nexus-Delivery-Id': input.deliveryId,
    'Nexus-Delivery-Attempt': String(input.attempt),
  };
}

/** Strip characters Postgres text columns cannot store, then redact token-shaped strings. */
function cleanText(value: string, maxChars: number): string {
  // eslint-disable-next-line no-control-regex
  return redactString(value.replace(/\u0000/g, '')).slice(0, maxChars);
}

/** Keep an allowlisted subset of response headers and a redacted, size-bounded body excerpt. */
export function sanitizeResponse(res: Pick<SafeResponse, 'headers' | 'bodyExcerpt'>): {
  headers: Record<string, string>;
  bodyExcerpt: string;
} {
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(res.headers)) {
    const key = k.toLowerCase();
    if (RESPONSE_HEADER_ALLOWLIST.has(key)) headers[key] = cleanText(v, 512);
  }
  const excerptBytes = Buffer.from(res.bodyExcerpt, 'utf8').subarray(0, RESPONSE_EXCERPT_BYTES);
  return {
    headers: redact(headers),
    bodyExcerpt: cleanText(excerptBytes.toString('utf8'), RESPONSE_EXCERPT_BYTES),
  };
}

/** Human-readable, secret-free description of a transport failure. */
export function describeDeliveryError(err: unknown): string {
  if (err instanceof UnsafeUrlError) return `Blocked by SSRF protection: ${err.message}`;
  if (err instanceof Error) {
    if (err.name === 'TimeoutError' || err.name === 'AbortError')
      return `Timed out after ${DELIVERY_TIMEOUT_MS / 1000}s`;
    const cause = (err as { cause?: unknown }).cause;
    if (cause instanceof UnsafeUrlError) return `Blocked by SSRF protection: ${cause.message}`;
    const code =
      cause && typeof cause === 'object' && 'code' in cause
        ? String((cause as { code: unknown }).code)
        : null;
    if (cause instanceof Error && (cause.name === 'TimeoutError' || /timeout/i.test(cause.name)))
      return `Timed out after ${DELIVERY_TIMEOUT_MS / 1000}s`;
    return cleanText(code ? `Connection failed (${code})` : `Request failed: ${err.message}`, 1000);
  }
  return 'Request failed';
}

export type DeliveryOutcome = Exclude<WebhookDeliveryStatus, 'pending'> | 'skipped';

export interface DeliveryResult {
  outcome: DeliveryOutcome;
  /** Why nothing was sent (outcome 'skipped'). */
  reason?:
    | 'not_found'
    | 'locked'
    | 'already_succeeded'
    | 'terminal'
    | 'endpoint_disabled'
    | 'not_due'
    | 'organization_deleted';
  attemptNumber?: number;
  responseStatus?: number | null;
}

const skipped = (reason: NonNullable<DeliveryResult['reason']>): DeliveryResult => ({
  outcome: 'skipped',
  reason,
});

/**
 * Attempt one delivery. Automatic attempts (`manual: false`, the job processor) skip
 * deliveries that are not due, terminal (dead/failed) or whose endpoint is disabled. Manual
 * attempts (operator retry, test ping) also run for dead/failed deliveries and disabled
 * endpoints; a failed manual retry of a dead delivery leaves it dead.
 */
export async function deliverWebhook(
  ctx: AppContext,
  deliveryId: string,
  options: { manual?: boolean } = {},
): Promise<DeliveryResult> {
  const manual = options.manual ?? false;
  if (!isUuid(deliveryId)) return skipped('not_found');
  const d = schema.webhookDeliveries;
  const e = schema.webhookEndpoints;

  // 1. Claim: decide whether this attempt may run and take the lease (short transaction).
  const claim = await inTransaction(ctx, async (tx) => {
    const [row] = await tx
      .select({ delivery: d, endpoint: e, orgDeletedAt: schema.organizations.deletedAt })
      .from(d)
      .innerJoin(e, eq(e.id, d.endpointId))
      .innerJoin(schema.organizations, eq(schema.organizations.id, d.organizationId))
      .where(eq(d.id, deliveryId))
      .limit(1)
      .for('update', { of: d, skipLocked: true });
    if (!row) {
      // A plain read is not blocked by the row lock: it tells "being claimed" from "absent".
      const [exists] = await tx.select({ id: d.id }).from(d).where(eq(d.id, deliveryId)).limit(1);
      return skipped(exists ? 'locked' : 'not_found');
    }
    const { delivery, endpoint } = row;
    const now = ctx.clock.now();
    if (delivery.lockedUntil && delivery.lockedUntil.getTime() > now.getTime())
      return skipped('locked');
    if (delivery.status === 'succeeded') return skipped('already_succeeded');
    // Kept pending: nothing is sent for a deleted organization (purged after its grace period).
    if (row.orgDeletedAt) return skipped('organization_deleted');
    if (!manual) {
      if (delivery.status === 'dead' || delivery.status === 'failed') return skipped('terminal');
      if (!endpoint.enabled) return skipped('endpoint_disabled');
      if (delivery.nextAttemptAt && delivery.nextAttemptAt.getTime() > now.getTime() + DUE_SLACK_MS)
        return skipped('not_due');
    }
    const lockedUntil = new Date(now.getTime() + DELIVERY_LEASE_MS);
    // Bookkeeping only: the delivery's updated_at changes when the outcome is recorded.
    await tx
      .update(d)
      .set({ lockedUntil, updatedAt: sql`${d.updatedAt}` })
      .where(eq(d.id, delivery.id));
    return { delivery, endpoint, lockedUntil };
  });
  if ('outcome' in claim) return claim;
  const { delivery, endpoint, lockedUntil } = claim;

  // 2. Send, with no transaction open.
  const attemptNumber = delivery.attemptCount + 1;
  const rawBody = JSON.stringify(delivery.payload);
  let headers: Record<string, string> = {};
  let response: SafeResponse | null = null;
  let error: string | null = null;
  const started = performance.now();
  try {
    const secret = ctx.secretBox.decrypt(endpoint.secretEncrypted, endpoint.id);
    headers = buildDeliveryHeaders({
      secret,
      rawBody,
      eventId: delivery.eventId,
      eventType: delivery.eventType,
      deliveryId: delivery.id,
      attempt: attemptNumber,
      timestamp: Math.floor(ctx.clock.now().getTime() / 1000),
    });
  } catch {
    error = 'The signing secret could not be decrypted';
  }
  if (error === null) {
    try {
      response = await safeFetch(
        endpoint.url,
        { method: 'POST', headers, body: rawBody, timeoutMs: DELIVERY_TIMEOUT_MS },
        outboundPolicy(ctx.env),
        RESPONSE_EXCERPT_BYTES,
      );
    } catch (err) {
      error = describeDeliveryError(err);
    }
  }
  const durationMs = response?.durationMs ?? Math.round(performance.now() - started);
  const ok = response !== null && response.status >= 200 && response.status < 300;
  if (response && !ok) error = `Endpoint responded with HTTP ${response.status}`;
  const sanitized = response ? sanitizeResponse(response) : null;

  const finishedAt = ctx.clock.now();
  let status: Exclude<WebhookDeliveryStatus, 'pending'>;
  let nextAttemptAt: Date | null = null;
  if (ok) {
    status = 'succeeded';
  } else if (manual && (delivery.status === 'dead' || delivery.status === 'failed')) {
    status = delivery.status;
  } else if (delivery.eventType === PING_EVENT_TYPE) {
    status = 'failed';
  } else {
    const delay = retryDelayMs(attemptNumber);
    if (delay === null) {
      status = 'dead';
    } else {
      status = 'retrying';
      nextAttemptAt = new Date(finishedAt.getTime() + delay);
    }
  }

  // 3. Record the outcome and release the lease (short transaction).
  return inTransaction(ctx, async (tx, hooks) => {
    // Fenced on our lease: if it expired and another attempt claimed the delivery meanwhile,
    // that attempt owns the row; ours is not recorded (the receiver deduplicates on the event id).
    const [owned] = await tx
      .update(d)
      .set({
        status,
        attemptCount: attemptNumber,
        lastAttemptAt: finishedAt,
        nextAttemptAt,
        lastResponseStatus: response?.status ?? null,
        lastError: ok ? null : error,
        lockedUntil: null,
      })
      .where(and(eq(d.id, delivery.id), eq(d.lockedUntil, lockedUntil)))
      .returning({ id: d.id });
    if (!owned) {
      ctx.logger.warn(
        { deliveryId: delivery.id, attemptNumber },
        'webhook delivery lease lost before the outcome was recorded',
      );
      return skipped('locked');
    }

    await tx.insert(schema.webhookDeliveryAttempts).values({
      organizationId: delivery.organizationId,
      deliveryId: delivery.id,
      attemptNumber,
      // The signature header value is replaced by redact() (sensitive header name).
      requestHeaders: redact(headers),
      responseStatus: response?.status ?? null,
      responseHeaders: sanitized?.headers ?? null,
      responseBodyExcerpt: sanitized?.bodyExcerpt ?? null,
      error,
      durationMs,
      manual,
    });

    if (ok) {
      if (endpoint.consecutiveFailures > 0)
        await tx.update(e).set({ consecutiveFailures: 0 }).where(eq(e.id, endpoint.id));
    } else {
      const [health] = await tx
        .update(e)
        .set({ consecutiveFailures: sql`${e.consecutiveFailures} + 1` })
        .where(eq(e.id, endpoint.id))
        .returning({ failures: e.consecutiveFailures, enabled: e.enabled });
      if (health && health.enabled && health.failures >= AUTO_DISABLE_AFTER_FAILURES) {
        await tx
          .update(e)
          .set({
            enabled: false,
            disabledReason: `Disabled automatically after ${health.failures} consecutive failed delivery attempts`,
          })
          .where(eq(e.id, endpoint.id));
        await recordAudit(tx, {
          organizationId: delivery.organizationId,
          actor: { type: 'system', id: null },
          action: 'webhook.updated',
          targetType: 'webhook',
          targetId: endpoint.id,
          metadata: { autoDisabled: true, consecutiveFailures: health.failures },
        });
      }
    }

    if (status === 'retrying' && nextAttemptAt) {
      const delay = nextAttemptAt.getTime() - finishedAt.getTime();
      hooks.afterCommit(() =>
        ctx.queues.enqueue(
          'webhooks:deliver',
          { deliveryId: delivery.id },
          { jobId: deliveryJobId(delivery.id, attemptNumber + 1), delay },
        ),
      );
    }
    return { outcome: status, attemptNumber, responseStatus: response?.status ?? null };
  });
}
