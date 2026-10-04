import { performance } from 'node:perf_hooks';
import {
  jobs,
  MAINTENANCE_TASKS,
  QUEUE_NAMES,
  type CoreRuntime,
  type QueueName,
} from '@nexus/core';
import type { Prisma } from '@nexus/db';
import { Worker, type Job } from 'bullmq';
import { processors } from './processors.js';
import { DEFAULT_RELAY_OPTIONS, RelayLoop, type RelayLoopOptions } from './relay-loop.js';

/*
 * Worker composition: one BullMQ worker per queue, the outbox relay loop, the
 * maintenance schedules and periodic gauges. Any number of worker processes can run
 * side by side: the relay claims events with SKIP LOCKED, queues hand each job to one
 * worker, and maintenance schedules are upserted under fixed ids (one job per period
 * cluster-wide).
 */

export const DEFAULT_CONCURRENCY: Readonly<Record<QueueName, number>> = {
  notifications: 8,
  email: 4,
  webhooks: 16,
  automations: 4,
  'search-index': 8,
  maintenance: 1,
};

export interface WorkerOptions {
  concurrency?: Partial<Record<QueueName, number>>;
  /** Outbox relay settings; `false` disables the relay (e.g. a queue-only worker). */
  relay?: Partial<RelayLoopOptions> | false;
  /** Upsert the maintenance schedules (default true). */
  schedules?: boolean;
  /** How often outbox lag and queue depth gauges are refreshed (ms). */
  gaugeIntervalMs?: number;
}

export interface RunningWorker {
  relay: RelayLoop | null;
  workers: Map<QueueName, Worker>;
  /** Readiness: database and Redis reachable, relay not stuck. */
  ready(): Promise<{ ready: boolean; checks: Record<string, boolean> }>;
  close(): Promise<void>;
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export async function startWorker(
  runtime: CoreRuntime,
  options: WorkerOptions = {},
): Promise<RunningWorker> {
  const { deps } = runtime;
  const prefix = deps.queues.prefix;
  const workers = new Map<QueueName, Worker>();

  for (const name of Object.values(QUEUE_NAMES)) {
    const processor = processors[name] as (d: typeof deps, data: unknown) => Promise<unknown>;
    const worker = new Worker(
      name,
      async (job: Job) => {
        const started = performance.now();
        try {
          const result = await processor(deps, job.data);
          deps.metrics.increment('jobs_processed_total', { queue: name, outcome: 'success' });
          return result;
        } catch (err) {
          deps.metrics.increment('jobs_processed_total', { queue: name, outcome: 'failure' });
          throw err;
        } finally {
          deps.metrics.observe('job_duration_seconds', (performance.now() - started) / 1000, {
            queue: name,
          });
        }
      },
      {
        connection: runtime.bullConnection,
        prefix,
        concurrency: options.concurrency?.[name] ?? DEFAULT_CONCURRENCY[name],
        // Maintenance tasks can legitimately run for a while.
        lockDuration: name === 'maintenance' ? 5 * 60_000 : 60_000,
      },
    );
    worker.on('failed', (job, err) => {
      if (!job) return;
      const attempts = job.opts.attempts ?? 1;
      const final = job.attemptsMade >= attempts || err.name === 'UnrecoverableError';
      // Job payloads hold ids only (never secrets), so they are safe to log and keep.
      deps.logger[final ? 'error' : 'warn'](
        { err, queue: name, jobId: job.id, job: job.name, attempt: job.attemptsMade },
        final ? 'job failed permanently' : 'job failed; will retry',
      );
      if (!final || !job.id) return;
      const data = { queue: name, jobId: job.id, name: job.name };
      deps.db.jobFailure
        .upsert({
          where: { queue_jobId: { queue: name, jobId: job.id } },
          create: {
            ...data,
            data: job.data as Prisma.InputJsonValue,
            error: errorMessage(err).slice(0, 2000),
            attempts: job.attemptsMade,
          },
          update: {
            error: errorMessage(err).slice(0, 2000),
            attempts: job.attemptsMade,
            failedAt: deps.now(),
            resolvedAt: null,
          },
        })
        .catch((e: unknown) => deps.logger.error({ err: e, ...data }, 'dead-letter write failed'));
    });
    worker.on('error', (err) => deps.logger.error({ err, queue: name }, 'queue worker error'));
    workers.set(name, worker);
  }

  if (options.schedules ?? true) {
    const queue = deps.queues.get(QUEUE_NAMES.maintenance);
    for (const task of MAINTENANCE_TASKS) {
      await queue.upsertJobScheduler(
        `maintenance__${task}`,
        { every: jobs.MAINTENANCE_SCHEDULE[task].every },
        {
          name: task,
          data: { task },
          opts: { attempts: 3, backoff: { type: 'exponential', delay: 10_000 } },
        },
      );
    }
  }

  const relay =
    options.relay === false
      ? null
      : new RelayLoop(deps, { ...DEFAULT_RELAY_OPTIONS, ...(options.relay ?? {}) });
  relay?.start();

  const refreshGauges = async () => {
    try {
      deps.metrics.gauge('outbox_lag_seconds', await jobs.outboxLagSeconds(deps));
      const counts = await deps.queues.counts();
      for (const [queue, states] of Object.entries(counts))
        for (const [state, n] of Object.entries(states))
          deps.metrics.gauge('queue_jobs', n, { queue, state });
    } catch (err) {
      deps.logger.warn({ err }, 'gauge refresh failed');
    }
  };
  const gaugeTimer = setInterval(() => void refreshGauges(), options.gaugeIntervalMs ?? 15_000);
  gaugeTimer.unref();

  return {
    relay,
    workers,
    async ready() {
      const [database, redis] = await Promise.all([
        deps.db.$queryRaw`SELECT 1`.then(
          () => true,
          () => false,
        ),
        deps.redis.ping().then(
          (r) => r === 'PONG',
          () => false,
        ),
      ]);
      const relayOk = relay ? relay.healthy() : true;
      const workersRunning = [...workers.values()].every((w) => w.isRunning());
      const checks = { database, redis, relay: relayOk, workers: workersRunning };
      return { ready: Object.values(checks).every(Boolean), checks };
    },
    async close() {
      clearInterval(gaugeTimer);
      await relay?.stop();
      // Waits for active jobs to finish (they are idempotent if the process dies anyway).
      await Promise.allSettled([...workers.values()].map((w) => w.close()));
    },
  };
}
