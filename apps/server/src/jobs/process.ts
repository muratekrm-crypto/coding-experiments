import { UnrecoverableError } from 'bullmq';
import { and, eq, isNotNull } from 'drizzle-orm';
import { schema, type Executor } from '@nexus/db';
import type { AppContext } from '../context';
import { redact, redactString } from '../lib/redact';
import { OUTBOX_CONSUMERS, type OutboxConsumer } from './consumers';
import { fanoutEvent, loadOutboxEvent } from './dispatcher';
import { MAINTENANCE_HANDLERS } from './maintenance';
import { deliverWebhook } from '../modules/webhooks/delivery';
import { MAINTENANCE_TASKS, splitJobKey, type JobKey, type JobPayloads } from './queues';
import { withSpan } from '../lib/tracing';

/**
 * Job processing wrapper shared by the BullMQ workers (jobs/runtime.ts) and tests (which run
 * jobs inline): handler lookup, metrics (jobsTotal / jobDuration), structured logs with the job
 * id, and the dead-letter record — when the final attempt fails, a job_failures row with the
 * redacted payload is written. Retries themselves are BullMQ's (queue default: 5 attempts,
 * exponential backoff); handlers throw UnrecoverableError for failures retrying cannot fix.
 */
export interface JobInfo {
  id: string | null;
  /** Attempts already made before this one (BullMQ `job.attemptsMade`). */
  attemptsMade: number;
  /** Total attempts allowed (BullMQ `job.opts.attempts`). Inline runs default to 1. */
  maxAttempts: number;
}

export type JobHandler<K extends JobKey> = (
  ctx: AppContext,
  data: JobPayloads[K],
  job: JobInfo,
) => Promise<unknown>;

function consumerJob(name: OutboxConsumer['name']): JobHandler<`${typeof name}:event`> {
  return async (ctx, data) => {
    const consumer = OUTBOX_CONSUMERS.find((c) => c.name === name);
    if (!consumer) throw new UnrecoverableError(`No outbox consumer named ${name}`);
    const event = await loadOutboxEvent(ctx.db, data.eventId);
    // Purged by retention or never committed: nothing to do (at-least-once, idempotent).
    if (!event) return { skipped: 'event_not_found' };
    if (!consumer.accepts(event)) return { skipped: 'not_accepted' };
    // A deleted organization is kept for its grace period, but nothing acts on its behalf any
    // more: no notifications, webhook or integration traffic, automation runs.
    if (await isOrganizationDeleted(ctx.db, event.organizationId))
      return { skipped: 'organization_deleted' };
    await consumer.handle(ctx, event);
    return undefined;
  };
}

async function isOrganizationDeleted(db: Executor, orgId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: schema.organizations.id })
    .from(schema.organizations)
    .where(and(eq(schema.organizations.id, orgId), isNotNull(schema.organizations.deletedAt)))
    .limit(1);
  return row !== undefined;
}

const KNOWN_TASKS: ReadonlySet<string> = new Set(MAINTENANCE_TASKS);

/**
 * Handler per job key. 'webhooks:deliver' delegates to the webhooks module, which never throws
 * on HTTP failure: it records the attempt and schedules its own delayed retry job.
 */
export const JOB_HANDLERS: { [K in JobKey]: JobHandler<K> } = {
  'events:fanout': async (ctx, data) => ({ jobs: await fanoutEvent(ctx, data.eventId) }),
  'notifications:event': consumerJob('notifications'),
  'webhooks:event': consumerJob('webhooks'),
  'automations:event': consumerJob('automations'),
  'integrations:event': consumerJob('integrations'),
  'email:send': async (ctx, data) => ({ result: await ctx.email.deliver(data.emailId) }),
  'webhooks:deliver': async (ctx, data) =>
    deliverWebhook(ctx, data.deliveryId, { manual: data.manual ?? false }),
  'maintenance:task': async (ctx, data) => {
    if (!KNOWN_TASKS.has(data.task))
      throw new UnrecoverableError(`Unknown maintenance task ${String(data.task)}`);
    const result = await MAINTENANCE_HANDLERS[data.task](ctx);
    return { task: data.task, affected: result?.affected ?? 0 };
  },
};

export function isJobKey(key: string): key is JobKey {
  return Object.prototype.hasOwnProperty.call(JOB_HANDLERS, key);
}

async function recordJobFailure(
  ctx: AppContext,
  key: JobKey,
  data: unknown,
  job: JobInfo,
  err: unknown,
): Promise<void> {
  const { queue, name } = splitJobKey(key);
  const message = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
  try {
    await ctx.db.insert(schema.jobFailures).values({
      queue,
      jobName: name,
      jobId: job.id?.slice(0, 255) ?? null,
      payload: redact((data ?? {}) as Record<string, unknown>),
      error: redactString(message).slice(0, 2000),
      attempts: job.attemptsMade + 1,
      failedAt: ctx.clock.now(),
    });
  } catch (dlqErr) {
    ctx.logger.error({ err: dlqErr, job: key, jobId: job.id }, 'could not record job failure');
  }
}

/** Run one job through its handler with metrics, logging and dead-lettering. Rethrows failures. */
export async function processJob<K extends JobKey>(
  ctx: AppContext,
  key: K,
  data: JobPayloads[K],
  info: Partial<JobInfo> = {},
): Promise<unknown> {
  const job: JobInfo = {
    id: info.id ?? null,
    attemptsMade: info.attemptsMade ?? 0,
    maxAttempts: Math.max(1, info.maxAttempts ?? 1),
  };
  const { queue, name } = splitJobKey(key);
  const log = ctx.logger.child({ jobId: job.id, job: key, attempt: job.attemptsMade + 1 });
  const stopTimer = ctx.metrics.jobDuration.startTimer({ queue, name });
  try {
    const handler = isJobKey(key) ? (JOB_HANDLERS[key] as JobHandler<K>) : null;
    if (!handler) throw new UnrecoverableError(`Unknown job ${String(key)}`);
    const result = await withSpan(
      `job ${key}`,
      { 'nexus.job': key, 'nexus.job.id': job.id ?? '', 'nexus.job.attempt': job.attemptsMade + 1 },
      () => handler(ctx, data, job),
    );
    stopTimer();
    ctx.metrics.jobsTotal.inc({ queue, name, outcome: 'completed' });
    log.debug({ result }, 'job completed');
    return result;
  } catch (err) {
    stopTimer();
    const final = err instanceof UnrecoverableError || job.attemptsMade + 1 >= job.maxAttempts;
    ctx.metrics.jobsTotal.inc({ queue, name, outcome: final ? 'dead' : 'retry' });
    if (final) {
      log.error({ err }, 'job failed permanently (dead-lettered)');
      await recordJobFailure(ctx, key, data, job, err);
    } else {
      log.warn({ err }, 'job failed; will retry');
    }
    throw err;
  }
}
