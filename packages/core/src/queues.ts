import { Queue, type JobsOptions } from 'bullmq';
import type { Redis } from 'ioredis';

/*
 * Background job queues (BullMQ on Redis).
 *
 * Producers pass deterministic job ids derived from the work item (event id, delivery
 * id, ...): BullMQ ignores an add whose id already exists, which makes enqueueing
 * idempotent. Consumers are idempotent too (database unique constraints), so a job
 * delivered twice — e.g. after a worker crash — has no duplicate effect.
 */

export const QUEUE_NAMES = {
  notifications: 'notifications',
  email: 'email',
  webhooks: 'webhooks',
  automations: 'automations',
  search: 'search-index',
  maintenance: 'maintenance',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export interface JobPayloads {
  notifications: { eventId: string };
  email:
    | { kind: 'notification-instant'; userId: string; orgId: string }
    | { kind: 'notification-digest'; userId: string; orgId: string };
  webhooks: { kind: 'deliver'; deliveryId: string } | { kind: 'fan-out'; eventId: string };
  automations: { eventId: string };
  'search-index': { orgId: string; entityType: string; entityId: string };
  maintenance: { task: MaintenanceTask };
}

export const MAINTENANCE_TASKS = [
  'expire-invitations',
  'cleanup-sessions',
  'cleanup-auth-tokens',
  'notification-digests',
  'notification-email-batches',
  'recurring-issues',
  'purge-trash',
  'retention',
  'webhook-retry-sweep',
  'purge-deleted-organizations',
] as const;
export type MaintenanceTask = (typeof MAINTENANCE_TASKS)[number];

export const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 2_000 },
  removeOnComplete: { age: 3_600, count: 2_000 },
  removeOnFail: { age: 7 * 24 * 3_600 },
};

export class Queues {
  private readonly queues = new Map<QueueName, Queue>();

  /** `prefix` namespaces all queue keys in Redis (BullMQ's default is "bull"). */
  constructor(
    private readonly connection: Redis,
    readonly prefix = 'bull',
  ) {}

  get(name: QueueName): Queue {
    let q = this.queues.get(name);
    if (!q) {
      q = new Queue(name, {
        connection: this.connection,
        prefix: this.prefix,
        defaultJobOptions: DEFAULT_JOB_OPTIONS,
      });
      this.queues.set(name, q);
    }
    return q;
  }

  /**
   * Adds a job. With `revive`, a job with the same id that already failed permanently
   * is retried instead (a plain add would be ignored as a duplicate); sweeps use this so
   * work whose job died is not stuck until the failed job expires.
   */
  async enqueue<N extends QueueName>(
    name: N,
    jobName: string,
    data: N extends keyof JobPayloads ? JobPayloads[N] : never,
    options: JobsOptions & { jobId?: string; revive?: boolean } = {},
  ): Promise<void> {
    const { revive, ...opts } = options;
    const queue = this.get(name);
    if (revive && opts.jobId) {
      const existing = await queue.getJob(opts.jobId);
      if (existing && (await existing.isFailed())) {
        await existing.retry('failed');
        return;
      }
    }
    await queue.add(jobName, data, opts);
  }

  async close(): Promise<void> {
    await Promise.allSettled([...this.queues.values()].map((q) => q.close()));
  }

  async counts(): Promise<Record<string, Record<string, number>>> {
    const out: Record<string, Record<string, number>> = {};
    for (const name of Object.values(QUEUE_NAMES)) {
      out[name] = await this.get(name).getJobCounts(
        'waiting',
        'active',
        'delayed',
        'failed',
        'completed',
      );
    }
    return out;
  }
}

/** BullMQ job ids may not contain ':'; normalize ids built from composite keys. */
export function jobId(...parts: string[]): string {
  return parts.join('__').replace(/:/g, '_');
}
