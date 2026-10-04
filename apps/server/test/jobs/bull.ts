import { randomBytes } from 'node:crypto';
import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { BullQueueClient, QUEUES, type QueueName } from '../../src/jobs/queues';
import { bullPrefix } from '../../src/jobs/runtime';
import type { Logger } from '../../src/lib/logger';

/**
 * A private BullMQ namespace on the shared test Redis: a unique key prefix per suite, removed
 * (queue obliterate) afterwards. Never flushes Redis.
 */
export interface BullTestEnv {
  connection: Redis;
  /** Redis key prefix (BullQueueClient appends "bull"). */
  redisPrefix: string;
  /** Full BullMQ prefix used by queues and workers. */
  prefix: string;
  client: BullQueueClient;
  queue(name: QueueName): Queue;
  cleanup(): Promise<void>;
}

export function createBullTestEnv(logger: Logger): BullTestEnv {
  const connection = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
    maxRetriesPerRequest: null,
    connectionName: 'nexus-test-bullmq',
  });
  const redisPrefix = `${process.env.REDIS_KEY_PREFIX ?? 'nexus:test:'}q${randomBytes(4).toString('hex')}:`;
  const prefix = bullPrefix(redisPrefix);
  const client = new BullQueueClient(connection, redisPrefix, logger);
  const queues = new Map<QueueName, Queue>();
  const queue = (name: QueueName) => {
    let q = queues.get(name);
    if (!q) {
      q = new Queue(name, { connection, prefix });
      queues.set(name, q);
    }
    return q;
  };
  return {
    connection,
    redisPrefix,
    prefix,
    client,
    queue,
    async cleanup() {
      for (const name of Object.values(QUEUES)) await queue(name).obliterate({ force: true });
      await Promise.all([...queues.values()].map((q) => q.close()));
      await client.close();
      await connection.quit();
    },
  };
}

/** Poll until `fn` returns a truthy value (or throw after `timeoutMs`). */
export async function waitFor<T>(
  fn: () => Promise<T | null | undefined | false>,
  timeoutMs = 10_000,
  everyMs = 50,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await fn();
    if (value) return value;
    if (Date.now() > deadline) throw new Error('waitFor timed out');
    await new Promise((r) => setTimeout(r, everyMs));
  }
}
