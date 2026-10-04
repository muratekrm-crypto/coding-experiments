import { and, asc, count, eq, inArray, isNull, sql } from 'drizzle-orm';
import { DOMAIN_EVENT_TYPES, type DomainEventType } from '@nexus/shared';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../context';
import type { OutboxEvent } from '../events/catalog';
import { OUTBOX_CONSUMERS, type OutboxConsumer } from './consumers';
import type { JobKey } from './queues';

/**
 * Outbox dispatcher: moves committed domain events (outbox_events) onto the consumer queues.
 *
 * Delivery is at-least-once: an event is marked dispatched only after every accepting
 * consumer's job was enqueued. Job ids are deterministic (`<consumer>-<eventId>`; BullMQ forbids
 * ':' in custom ids), so a re-dispatch after a crash is deduplicated by BullMQ, and consumers
 * are idempotent on the event id anyway. Several dispatchers may run concurrently: rows are
 * claimed with FOR UPDATE SKIP LOCKED.
 */
export const CONSUMER_JOB_KEYS = {
  notifications: 'notifications:event',
  webhooks: 'webhooks:event',
  automations: 'automations:event',
  integrations: 'integrations:event',
} as const satisfies Record<OutboxConsumer['name'], JobKey>;

export const consumerJobId = (consumer: OutboxConsumer['name'], eventId: string): string =>
  `${consumer}-${eventId}`;

export const DISPATCH_BATCH_SIZE = 100;
/** An enqueue that does not finish in time (Redis down: commands queue offline) counts as failed. */
export const ENQUEUE_TIMEOUT_MS = 5_000;

const oe = schema.outboxEvents;
const KNOWN_TYPES: ReadonlySet<string> = new Set(DOMAIN_EVENT_TYPES);

export type OutboxRow = typeof oe.$inferSelect;

export function toOutboxEvent(row: OutboxRow): OutboxEvent | null {
  if (!KNOWN_TYPES.has(row.type)) return null;
  return {
    id: row.id,
    organizationId: row.organizationId,
    type: row.type as DomainEventType,
    aggregateType: row.aggregateType,
    aggregateId: row.aggregateId,
    actor: row.actor,
    payload: row.payload as unknown as OutboxEvent['payload'],
    causation: row.causation,
    createdAt: row.createdAt,
  };
}

/** Load one outbox event for a consumer job (null when it was purged or has an unknown type). */
export async function loadOutboxEvent(db: Executor, eventId: string): Promise<OutboxEvent | null> {
  const [row] = await db.select().from(oe).where(eq(oe.id, eventId)).limit(1);
  return row ? toOutboxEvent(row) : null;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`enqueue timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** Enqueue one job per accepting consumer. Returns the number of jobs enqueued. */
export async function enqueueForConsumers(
  ctx: Pick<AppContext, 'queues'>,
  event: Pick<OutboxEvent, 'id' | 'type'>,
  consumers: readonly OutboxConsumer[] = OUTBOX_CONSUMERS,
  timeoutMs = ENQUEUE_TIMEOUT_MS,
): Promise<number> {
  const targets = consumers.filter((c) => c.accepts(event));
  await Promise.all(
    targets.map((c) =>
      withTimeout(
        ctx.queues.enqueue(
          CONSUMER_JOB_KEYS[c.name],
          { eventId: event.id },
          { jobId: consumerJobId(c.name, event.id) },
        ),
        timeoutMs,
      ),
    ),
  );
  return targets.length;
}

export interface DispatchOptions {
  batchSize?: number;
  /** Override the consumer list (tests). Defaults to OUTBOX_CONSUMERS. */
  consumers?: readonly OutboxConsumer[];
  enqueueTimeoutMs?: number;
}

export interface DispatchResult {
  /** Events claimed in this round. */
  claimed: number;
  /** Events marked dispatched. */
  dispatched: number;
  /** Events whose enqueue failed (left pending; attempts/last_error updated). */
  failed: number;
  /** Jobs enqueued. */
  jobs: number;
}

/** One dispatch round: claim a batch of pending events, enqueue their jobs, mark them. */
export async function dispatchOnce(
  ctx: AppContext,
  options: DispatchOptions = {},
): Promise<DispatchResult> {
  const batchSize = options.batchSize ?? DISPATCH_BATCH_SIZE;
  const consumers = options.consumers ?? OUTBOX_CONSUMERS;
  const result = await inTransaction(ctx, async (tx) => {
    const rows = await tx
      .select({ id: oe.id, type: oe.type })
      .from(oe)
      .where(isNull(oe.dispatchedAt))
      .orderBy(asc(oe.createdAt), asc(oe.id))
      .limit(batchSize)
      .for('update', { skipLocked: true });
    if (rows.length === 0) return { claimed: 0, dispatched: 0, failed: 0, jobs: 0 };

    const outcomes = await Promise.allSettled(
      rows.map((row) =>
        KNOWN_TYPES.has(row.type)
          ? enqueueForConsumers(
              ctx,
              { id: row.id, type: row.type as DomainEventType },
              consumers,
              options.enqueueTimeoutMs,
            )
          : Promise.resolve(0),
      ),
    );
    const ok: string[] = [];
    const failed: Array<{ id: string; error: string }> = [];
    let jobs = 0;
    outcomes.forEach((o, i) => {
      const id = rows[i]!.id;
      if (o.status === 'fulfilled') {
        ok.push(id);
        jobs += o.value;
      } else {
        failed.push({ id, error: String((o.reason as Error)?.message ?? o.reason).slice(0, 1000) });
      }
    });
    if (ok.length) {
      await tx
        .update(oe)
        .set({ dispatchedAt: ctx.clock.now(), attempts: sql`${oe.attempts} + 1`, lastError: null })
        .where(inArray(oe.id, ok));
    }
    if (failed.length) {
      // All failures of a round share a cause in practice (queue unavailable): one statement.
      await tx
        .update(oe)
        .set({ attempts: sql`${oe.attempts} + 1`, lastError: failed[0]!.error })
        .where(
          inArray(
            oe.id,
            failed.map((f) => f.id),
          ),
        );
      ctx.logger.warn(
        { failed: failed.length, error: failed[0]!.error },
        'outbox dispatch: enqueue failed; will retry',
      );
    }
    return { claimed: rows.length, dispatched: ok.length, failed: failed.length, jobs };
  });
  await updateOutboxLag(ctx);
  return result;
}

export async function updateOutboxLag(ctx: AppContext): Promise<number> {
  const [row] = await ctx.db.select({ c: count() }).from(oe).where(isNull(oe.dispatchedAt));
  const pending = Number(row?.c ?? 0);
  ctx.metrics.outboxLag.set(pending);
  return pending;
}

/**
 * 'events:fanout' job: (re)deliver one event to every accepting consumer — used to replay an
 * event manually. Marks it dispatched if it was still pending.
 */
export async function fanoutEvent(ctx: AppContext, eventId: string): Promise<number> {
  const event = await loadOutboxEvent(ctx.db, eventId);
  if (!event) return 0;
  const jobs = await enqueueForConsumers(ctx, event);
  await ctx.db
    .update(oe)
    .set({ dispatchedAt: ctx.clock.now() })
    .where(and(eq(oe.id, eventId), isNull(oe.dispatchedAt)));
  return jobs;
}

export interface DispatcherHandle {
  stop(): Promise<void>;
}

/**
 * Background dispatch loop: drains full batches back-to-back, otherwise polls every
 * `intervalMs`; backs off exponentially (up to 30s) while enqueues or the database fail.
 */
export function startDispatcher(
  ctx: AppContext,
  options: DispatchOptions & { intervalMs?: number } = {},
): DispatcherHandle {
  const intervalMs = options.intervalMs ?? 500;
  const batchSize = options.batchSize ?? DISPATCH_BATCH_SIZE;
  let stopped = false;
  let wake: (() => void) | null = null;
  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, ms);
      wake = () => {
        clearTimeout(timer);
        resolve();
      };
    });
  let backoff = 0;
  const nextBackoff = () => (backoff = Math.min(backoff ? backoff * 2 : 1_000, 30_000));

  const loop = (async () => {
    while (!stopped) {
      try {
        const r = await dispatchOnce(ctx, { ...options, batchSize });
        if (r.failed > 0) {
          await sleep(nextBackoff());
          continue;
        }
        backoff = 0;
        if (r.claimed >= batchSize) continue;
      } catch (err) {
        ctx.logger.error({ err }, 'outbox dispatch round failed');
        await sleep(nextBackoff());
        continue;
      }
      await sleep(intervalMs);
    }
  })();

  return {
    async stop() {
      stopped = true;
      wake?.();
      await loop;
    },
  };
}
