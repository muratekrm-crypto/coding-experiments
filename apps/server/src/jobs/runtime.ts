import { Queue, UnrecoverableError, Worker } from 'bullmq';
import type { Redis } from 'ioredis';
import type { AppContext } from '../context';
import { WORKER_HEARTBEAT_KEY, WORKER_HEARTBEAT_TTL_SECONDS } from '../health/routes';
import { startDispatcher, type DispatcherHandle } from './dispatcher';
import { isJobKey, processJob } from './process';
import { QUEUES, type QueueName } from './queues';
import { registerMaintenanceSchedules } from './scheduler';

/**
 * Worker process runtime: one BullMQ Worker per queue, the outbox dispatcher loop, the
 * maintenance scheduler and a Redis heartbeat (read by the API's /ready). Started by
 * src/worker.ts; tests start it against a private queue prefix.
 */
export const QUEUE_CONCURRENCY: Record<QueueName, number> = {
  events: 5,
  notifications: 10,
  email: 5,
  // Webhook deliveries are I/O bound (remote HTTP with a 10s timeout).
  webhooks: 20,
  automations: 5,
  integrations: 5,
  // Maintenance tasks are heavy but rare; keep them from starving the pool.
  maintenance: 2,
};

export const HEARTBEAT_INTERVAL_MS = 10_000;

/** BullMQ key prefix; must match BullQueueClient (`<REDIS_KEY_PREFIX>bull`). */
export const bullPrefix = (redisKeyPrefix: string): string => `${redisKeyPrefix}bull`;

export interface WorkerRuntimeOptions {
  /** ioredis connection for BullMQ (maxRetriesPerRequest: null; no keyPrefix). */
  connection: Redis;
  /** Defaults to every queue in QUEUES. */
  queues?: readonly QueueName[];
  concurrency?: Partial<Record<QueueName, number>>;
  dispatcher?: boolean;
  dispatchIntervalMs?: number;
  scheduler?: boolean;
  heartbeat?: boolean;
  heartbeatIntervalMs?: number;
  /** Overrides `<REDIS_KEY_PREFIX>bull` (tests use a private prefix). */
  prefix?: string;
}

export interface WorkerRuntime {
  readonly workers: ReadonlyMap<QueueName, Worker>;
  status(): {
    queues: Record<string, { running: boolean; concurrency: number }>;
    dispatcher: boolean;
  };
  stop(options?: { timeoutMs?: number }): Promise<void>;
}

export async function writeHeartbeat(ctx: Pick<AppContext, 'redis' | 'clock'>): Promise<void> {
  await ctx.redis.set(
    WORKER_HEARTBEAT_KEY,
    ctx.clock.now().toISOString(),
    'EX',
    WORKER_HEARTBEAT_TTL_SECONDS,
  );
}

export async function startWorkerRuntime(
  ctx: AppContext,
  options: WorkerRuntimeOptions,
): Promise<WorkerRuntime> {
  const prefix = options.prefix ?? bullPrefix(ctx.env.REDIS_KEY_PREFIX);
  const queueNames = options.queues ?? (Object.values(QUEUES) as QueueName[]);
  const workers = new Map<QueueName, Worker>();

  for (const queue of queueNames) {
    const concurrency = options.concurrency?.[queue] ?? QUEUE_CONCURRENCY[queue];
    const worker = new Worker(
      queue,
      async (job) => {
        const key = `${queue}:${job.name}`;
        if (!isJobKey(key)) throw new UnrecoverableError(`Unknown job ${key}`);
        return processJob(ctx, key, job.data, {
          id: job.id ?? null,
          attemptsMade: job.attemptsMade,
          maxAttempts: job.opts.attempts ?? 1,
        });
      },
      { connection: options.connection, prefix, concurrency, autorun: true },
    );
    worker.on('error', (err) => ctx.logger.warn({ err, queue }, 'worker error'));
    workers.set(queue, worker);
  }

  let dispatcher: DispatcherHandle | null = null;
  if (options.dispatcher ?? true) {
    dispatcher = startDispatcher(ctx, { intervalMs: options.dispatchIntervalMs });
  }

  let schedulerQueue: Queue | null = null;
  if (options.scheduler ?? true) {
    schedulerQueue = new Queue(QUEUES.maintenance, { connection: options.connection, prefix });
    schedulerQueue.on('error', (err) => ctx.logger.warn({ err }, 'scheduler queue error'));
    try {
      await registerMaintenanceSchedules(schedulerQueue, ctx.logger);
    } catch (err) {
      // Not fatal: the next worker start (or another instance) registers them.
      ctx.logger.error({ err }, 'could not register maintenance schedules');
    }
  }

  let heartbeat: NodeJS.Timeout | null = null;
  if (options.heartbeat ?? true) {
    const beat = () =>
      writeHeartbeat(ctx).catch((err) => ctx.logger.warn({ err }, 'heartbeat failed'));
    await beat();
    heartbeat = setInterval(beat, options.heartbeatIntervalMs ?? HEARTBEAT_INTERVAL_MS);
    heartbeat.unref();
  }

  let stopping: Promise<void> | null = null;
  return {
    workers,
    status() {
      const queues: Record<string, { running: boolean; concurrency: number }> = {};
      for (const [name, w] of workers)
        queues[name] = { running: w.isRunning(), concurrency: w.concurrency };
      return { queues, dispatcher: dispatcher !== null && !stopping };
    },
    stop({ timeoutMs = 25_000 } = {}) {
      stopping ??= (async () => {
        if (heartbeat) clearInterval(heartbeat);
        await dispatcher?.stop();
        // Graceful: let active jobs finish; force-close what is still running at the deadline
        // (its lock expires and another worker retries it — handlers are idempotent).
        const graceful = Promise.all([...workers.values()].map((w) => w.close()));
        let timer: NodeJS.Timeout | undefined;
        const timedOut = await Promise.race([
          graceful.then(() => false),
          new Promise<boolean>((resolve) => {
            timer = setTimeout(() => resolve(true), timeoutMs);
          }),
        ]);
        clearTimeout(timer);
        if (timedOut) {
          ctx.logger.warn({ timeoutMs }, 'workers did not finish in time; forcing close');
          await Promise.all([...workers.values()].map((w) => w.close(true)));
        }
        await schedulerQueue?.close();
      })();
      return stopping;
    },
  };
}
