import { Queue, type JobsOptions } from 'bullmq';
import type { Redis } from 'ioredis';
import type { Logger } from '../lib/logger';

/**
 * Queue topology (BullMQ on Redis). Durable intent lives in Postgres (outbox_events,
 * email_outbox, webhook_deliveries); queues carry work items whose ids are deterministic so a
 * duplicate enqueue is ignored by BullMQ and a duplicate execution is ignored by the consumer's
 * unique constraints.
 */
export const QUEUES = {
  events: 'events',
  notifications: 'notifications',
  email: 'email',
  webhooks: 'webhooks',
  automations: 'automations',
  integrations: 'integrations',
  maintenance: 'maintenance',
} as const;
export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

export interface JobPayloads {
  /** Fan-out of one outbox event to consumers. */
  'events:fanout': { eventId: string };
  'notifications:event': { eventId: string };
  'email:send': { emailId: string };
  'webhooks:deliver': { deliveryId: string; manual?: boolean };
  /** Outbox event handed to the webhooks consumer (it creates deliveries). */
  'webhooks:event': { eventId: string };
  'automations:event': { eventId: string };
  'integrations:event': { eventId: string };
  'maintenance:task': { task: MaintenanceTask };
}
export type JobKey = keyof JobPayloads;

export const MAINTENANCE_TASKS = [
  'expire-invitations',
  'cleanup-sessions',
  'cleanup-verification-tokens',
  'notification-digests',
  'recurring-issues',
  'retention',
  'purge-deleted-orgs',
  'cleanup-attachments',
  'sweep-emails',
  'sweep-webhooks',
  'compact-documents',
] as const;
export type MaintenanceTask = (typeof MAINTENANCE_TASKS)[number];

export interface QueueClient {
  enqueue<K extends JobKey>(key: K, data: JobPayloads[K], opts?: JobsOptions): Promise<void>;
  close(): Promise<void>;
}

const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 2_000 },
  removeOnComplete: { age: 3600, count: 1000 },
  removeOnFail: { age: 7 * 24 * 3600 },
};

export function splitJobKey(key: JobKey): { queue: QueueName; name: string } {
  const [queue, name] = key.split(':') as [QueueName, string];
  return { queue, name };
}

export class BullQueueClient implements QueueClient {
  private readonly queues = new Map<QueueName, Queue>();

  constructor(
    private readonly connection: Redis,
    private readonly prefix: string,
    private readonly logger: Logger,
  ) {}

  private queue(name: QueueName): Queue {
    let q = this.queues.get(name);
    if (!q) {
      q = new Queue(name, {
        connection: this.connection,
        prefix: `${this.prefix}bull`,
        defaultJobOptions: DEFAULT_JOB_OPTIONS,
      });
      q.on('error', (err) => this.logger.warn({ err, queue: name }, 'queue error'));
      this.queues.set(name, q);
    }
    return q;
  }

  async enqueue<K extends JobKey>(key: K, data: JobPayloads[K], opts?: JobsOptions): Promise<void> {
    const { queue, name } = splitJobKey(key);
    await this.queue(queue).add(name, data, opts);
  }

  async close(): Promise<void> {
    await Promise.all([...this.queues.values()].map((q) => q.close()));
  }
}

/** Test double that records jobs instead of enqueueing them. */
export class RecordingQueueClient implements QueueClient {
  readonly jobs: Array<{ key: JobKey; data: unknown; opts?: JobsOptions }> = [];
  async enqueue<K extends JobKey>(key: K, data: JobPayloads[K], opts?: JobsOptions): Promise<void> {
    this.jobs.push({ key, data, opts });
  }
  async close(): Promise<void> {}
}
