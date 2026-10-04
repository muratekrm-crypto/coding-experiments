import { and, asc, eq, inArray, isNull, lte, or } from 'drizzle-orm';
import { schema } from '@nexus/db';
import type { AppContext } from '../../context';
import { deliveryJobId } from './delivery';

/** Only deliveries overdue by this much are considered lost (their own job should have run). */
const LOST_JOB_GRACE_MS = 2 * 60_000;
const SWEEP_BATCH = 500;

/**
 * Scheduled maintenance for the webhooks module (see jobs/maintenance.ts). Re-enqueues due
 * pending/retrying deliveries of enabled endpoints whose job was lost (Redis flush, crash
 * between commit and enqueue); deliveries of deleted organizations stay put. Idempotent: job ids are deterministic per attempt, and the
 * processor re-checks due-ness under a row lock.
 */
export async function sweepWebhookDeliveries(ctx: AppContext): Promise<{ affected: number }> {
  const d = schema.webhookDeliveries;
  const e = schema.webhookEndpoints;
  const cutoff = new Date(ctx.clock.now().getTime() - LOST_JOB_GRACE_MS);
  const due = await ctx.db
    .select({ id: d.id, attemptCount: d.attemptCount })
    .from(d)
    .innerJoin(e, eq(e.id, d.endpointId))
    .innerJoin(schema.organizations, eq(schema.organizations.id, d.organizationId))
    .where(
      and(
        inArray(d.status, ['pending', 'retrying']),
        or(isNull(d.nextAttemptAt), lte(d.nextAttemptAt, cutoff)),
        eq(e.enabled, true),
        isNull(schema.organizations.deletedAt),
      ),
    )
    .orderBy(asc(d.nextAttemptAt))
    .limit(SWEEP_BATCH);
  for (const row of due) {
    await ctx.queues.enqueue(
      'webhooks:deliver',
      { deliveryId: row.id },
      { jobId: deliveryJobId(row.id, row.attemptCount + 1) },
    );
  }
  return { affected: due.length };
}
