import { and, eq, inArray, sql } from 'drizzle-orm';
import { schema } from '@nexus/db';
import type { AppContext } from '../../context';
import type { OutboxEvent } from '../../events/catalog';
import type { OutboxConsumer } from '../../jobs/consumers';
import { buildWebhookBody, deliveryJobId } from './delivery';
import { isShareableOutbound } from './eligibility';

/**
 * Fan an outbox event out to the organization's enabled webhook endpoints subscribed to its
 * type (or to '*'). Idempotent: deliveries are unique per (endpoint, event), so handling the
 * same event twice creates no duplicates; jobs use deterministic ids, so re-enqueueing the
 * first attempt of a still-pending delivery is a no-op in BullMQ.
 */
export async function fanOutWebhookEvent(
  ctx: AppContext,
  event: OutboxEvent,
): Promise<{ deliveryIds: string[] }> {
  const e = schema.webhookEndpoints;
  const endpoints = await ctx.db
    .select({ id: e.id })
    .from(e)
    .where(
      and(
        eq(e.organizationId, event.organizationId),
        eq(e.enabled, true),
        sql`(${event.type} = ANY(${e.events}) OR '*' = ANY(${e.events}))`,
      ),
    );
  if (endpoints.length === 0) return { deliveryIds: [] };
  if (!(await isShareableOutbound(ctx.db, event))) return { deliveryIds: [] };

  const payload = buildWebhookBody({
    id: event.id,
    type: event.type,
    createdAt: event.createdAt,
    organizationId: event.organizationId,
    data: event.payload as unknown as Record<string, unknown>,
  });
  const now = ctx.clock.now();
  const d = schema.webhookDeliveries;
  await ctx.db
    .insert(d)
    .values(
      endpoints.map((endpoint) => ({
        organizationId: event.organizationId,
        endpointId: endpoint.id,
        eventId: event.id,
        eventType: event.type,
        payload: payload as unknown as Record<string, unknown>,
        status: 'pending' as const,
        nextAttemptAt: now,
      })),
    )
    .onConflictDoNothing({ target: [d.endpointId, d.eventId] });

  // Enqueue the first attempt of every delivery of this event that has not been tried yet —
  // including ones inserted by an earlier run that crashed before enqueueing.
  const pending = await ctx.db
    .select({ id: d.id })
    .from(d)
    .where(
      and(
        eq(d.organizationId, event.organizationId),
        eq(d.eventId, event.id),
        inArray(
          d.endpointId,
          endpoints.map((x) => x.id),
        ),
        eq(d.status, 'pending'),
        eq(d.attemptCount, 0),
      ),
    );
  for (const row of pending) {
    await ctx.queues.enqueue(
      'webhooks:deliver',
      { deliveryId: row.id },
      { jobId: deliveryJobId(row.id, 1) },
    );
  }
  return { deliveryIds: pending.map((r) => r.id) };
}

/** Outbox consumer for the webhooks module (idempotent; see jobs/consumers.ts). */
export const webhooksConsumer: OutboxConsumer = {
  name: 'webhooks',
  // Any domain event may have subscribers; the handler filters with one indexed query.
  accepts: () => true,
  handle: async (ctx, event) => {
    await fanOutWebhookEvent(ctx, event);
  },
};
