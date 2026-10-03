import { Redis } from 'ioredis';
import { createDb } from '@nexus/db';
import type { Env } from './config/env';
import { systemClock, type AppContext, type Clock } from './context';
import {
  ConsoleEmailProvider,
  DevEmailProvider,
  EmailService,
  SmtpEmailProvider,
  type EmailProvider,
} from './email/service';
import { BullQueueClient, type QueueClient } from './jobs/queues';
import { parseEncryptionKey, SecretBox } from './lib/crypto';
import { JwtService } from './lib/jwt';
import { createLogger, type Logger } from './lib/logger';
import { createMetrics } from './lib/metrics';
import { NoopRateLimiter, RedisRateLimiter, type RateLimiter } from './lib/rate-limit';
import { RedisRealtimePublisher, type RealtimePublisher } from './realtime/publisher';
import { PostgresSearchProvider } from './search/postgres';
import { createStorage, type StorageDriver } from './storage/driver';

export interface ContextOverrides {
  clock?: Clock;
  queues?: QueueClient;
  realtime?: RealtimePublisher;
  rateLimiter?: RateLimiter;
  emailProvider?: EmailProvider;
  storage?: StorageDriver;
  logger?: Logger;
  collectDefaultMetrics?: boolean;
}

export function createRedis(env: Env, name: string, logger: Logger): Redis {
  const redis = new Redis(env.REDIS_URL, {
    keyPrefix: env.REDIS_KEY_PREFIX,
    connectionName: `nexus-${name}`,
    maxRetriesPerRequest: 2,
    enableOfflineQueue: true,
    retryStrategy: (times) => Math.min(times * 200, 5_000),
    lazyConnect: false,
  });
  redis.on('error', (err) =>
    logger.warn({ err: { message: err.message } }, `redis(${name}) error`),
  );
  return redis;
}

/** Build every process-wide dependency. Used by the API, the worker, scripts and tests. */
export function createAppContext(
  env: Env,
  service: 'api' | 'worker' | 'script',
  overrides: ContextOverrides = {},
): AppContext {
  const logger =
    overrides.logger ??
    createLogger({ level: env.LOG_LEVEL, pretty: env.LOG_PRETTY, service: `nexus-${service}` });
  const metrics = createMetrics(`nexus-${service}`, overrides.collectDefaultMetrics ?? !env.isTest);
  const { db, pool } = createDb({
    url: env.DATABASE_URL,
    max: env.DATABASE_POOL_MAX,
    statementTimeoutMs: env.DATABASE_STATEMENT_TIMEOUT_MS,
    applicationName: `nexus-${service}`,
    onQuery: env.DATABASE_LOG_QUERIES
      ? (sql, params) => logger.debug({ sql, paramCount: params.length }, 'sql')
      : undefined,
  });
  const redis = createRedis(env, service, logger);
  // BullMQ requires a connection without keyPrefix and with unlimited retries per request.
  const queueRedis = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    connectionName: `nexus-${service}-queue`,
  });
  queueRedis.on('error', (err) =>
    logger.warn({ err: { message: err.message } }, 'redis(queue) error'),
  );
  const queues = overrides.queues ?? new BullQueueClient(queueRedis, env.REDIS_KEY_PREFIX, logger);
  if (overrides.queues) queueRedis.disconnect();

  const emailProvider =
    overrides.emailProvider ??
    (env.EMAIL_PROVIDER === 'smtp' && env.SMTP_URL
      ? new SmtpEmailProvider(env.SMTP_URL)
      : env.EMAIL_PROVIDER === 'console'
        ? new ConsoleEmailProvider(logger)
        : new DevEmailProvider());
  const rateLimiter =
    overrides.rateLimiter ??
    (env.RATE_LIMIT_ENABLED
      ? new RedisRateLimiter(redis, (err) =>
          logger.warn({ err }, 'rate limiter fell back to memory'),
        )
      : new NoopRateLimiter());

  return {
    env,
    db,
    pool,
    redis,
    logger,
    metrics,
    rateLimiter,
    jwt: new JwtService(env.JWT_SECRET, env.ACCESS_TOKEN_TTL_SECONDS, () =>
      (overrides.clock ?? systemClock).now(),
    ),
    secretBox: new SecretBox(parseEncryptionKey(env.ENCRYPTION_KEY)),
    realtime: overrides.realtime ?? new RedisRealtimePublisher(redis, logger),
    queues,
    email: new EmailService(db, queues, emailProvider, env.EMAIL_FROM, logger),
    storage: overrides.storage ?? createStorage(env.STORAGE_DRIVER, env.STORAGE_LOCAL_DIR),
    search: new PostgresSearchProvider(db),
    clock: overrides.clock ?? systemClock,
  };
}

export async function closeAppContext(ctx: AppContext): Promise<void> {
  await Promise.allSettled([ctx.queues.close(), ctx.redis.quit(), ctx.pool.end()]);
}
