import { Redis, type RedisOptions } from 'ioredis';
import type { Logger } from './logger.js';

export type RedisRole = 'main' | 'subscriber' | 'publisher' | 'bullmq';

/**
 * Creates a Redis client tuned for its role:
 *  - main/publisher: fail fast when Redis is down (no unbounded offline queue), so
 *    callers can degrade gracefully (rate limiter falls back to memory, realtime
 *    publish is best-effort).
 *  - subscriber: dedicated connection (Redis requires it for SUBSCRIBE).
 *  - bullmq: BullMQ requires maxRetriesPerRequest = null.
 */
export function createRedis(url: string, role: RedisRole, logger?: Logger): Redis {
  const options: RedisOptions = {
    connectionName: `nexus-${role}`,
    connectTimeout: 5_000,
    maxRetriesPerRequest: role === 'bullmq' ? null : 1,
    enableOfflineQueue: role === 'bullmq' || role === 'subscriber',
    retryStrategy: (times) => Math.min(times * 200, 5_000),
    lazyConnect: false,
  };
  const client = new Redis(url, options);
  let lastLogged = 0;
  client.on('error', (err: Error) => {
    // Avoid log storms during an outage: at most one error line per 10s per client.
    const now = Date.now();
    if (now - lastLogged > 10_000) {
      lastLogged = now;
      logger?.warn({ role, err: { message: err.message } }, 'redis connection error');
    }
  });
  return client;
}

export async function redisHealthy(client: Redis, timeoutMs = 1_000): Promise<boolean> {
  try {
    const pong = await Promise.race([
      client.ping(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs)),
    ]);
    return pong === 'PONG';
  } catch {
    return false;
  }
}
