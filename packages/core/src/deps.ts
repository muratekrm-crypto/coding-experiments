import { createDb, type Db, type DbHandle } from '@nexus/db';
import type { Redis } from 'ioredis';
import type { Config } from './config.js';
import { Encryptor } from './crypto.js';
import { EmailService, createEmailTransport, type EmailTransport } from './email/provider.js';
import { RedisRealtimePublisher, type RealtimePublisher } from './events.js';
import { createLogger, type Logger } from './logger.js';
import {
  NoopMetrics,
  PrometheusMetrics,
  SlowSpanTracer,
  type Metrics,
  type Tracer,
} from './observability.js';
import { Queues } from './queues.js';
import {
  FailoverRateLimiter,
  MemoryRateLimiter,
  NoopRateLimiter,
  RedisRateLimiter,
  type RateLimiter,
} from './rate-limit.js';
import { createRedis } from './redis.js';
import { PostgresSearchProvider, type SearchProvider } from './search.js';
import { LocalDiskStorage, type StorageProvider } from './storage.js';

/**
 * Everything a service needs, created once per process. Services receive this
 * explicitly (no globals), which keeps them testable with real or fake parts.
 */
export interface CoreDeps {
  config: Config;
  db: Db;
  redis: Redis;
  logger: Logger;
  metrics: Metrics;
  tracer: Tracer;
  realtime: RealtimePublisher;
  queues: Queues;
  email: EmailService;
  storage: StorageProvider;
  search: SearchProvider;
  rateLimiter: RateLimiter;
  encryptor: Encryptor;
  now: () => Date;
}

export interface CoreRuntime {
  deps: CoreDeps;
  dbHandle: DbHandle;
  /** Dedicated connection for BullMQ (requires maxRetriesPerRequest=null). */
  bullConnection: Redis;
  shutdown: () => Promise<void>;
}

export interface CreateRuntimeOptions {
  service: 'api' | 'worker' | 'test' | 'script';
  logger?: Logger;
  emailTransport?: EmailTransport;
  realtime?: RealtimePublisher;
  metrics?: Metrics;
  rateLimiter?: RateLimiter;
  slowQueryMs?: number;
  /** Redis key prefix for job queues (tests isolate themselves with a unique one). */
  queuePrefix?: string;
}

export function createRuntime(config: Config, options: CreateRuntimeOptions): CoreRuntime {
  const logger =
    options.logger ??
    createLogger({
      service: `nexus-${options.service}`,
      level: config.log.level,
      pretty: config.log.pretty,
    });
  const metrics =
    options.metrics ??
    (config.isTest ? new NoopMetrics() : new PrometheusMetrics({ service: options.service }));
  const slowQueryMs = options.slowQueryMs ?? 500;
  const dbHandle = createDb({
    url: config.database.url,
    poolMax: config.database.poolMax,
    statementTimeoutMs: config.database.statementTimeoutMs,
    applicationName: `nexus-${options.service}`,
    onQuery: (e) => {
      metrics.observe('db_query_duration_seconds', e.durationMs / 1000);
      if (e.durationMs >= slowQueryMs)
        logger.warn({ durationMs: e.durationMs, query: e.query.slice(0, 500) }, 'slow query');
    },
    onPoolError: (err) => logger.error({ err }, 'database pool error'),
  });
  const redis = createRedis(config.redisUrl, 'main', logger);
  const publisherRedis = options.realtime
    ? null
    : createRedis(config.redisUrl, 'publisher', logger);
  const bullConnection = createRedis(config.redisUrl, 'bullmq', logger);
  const realtime = options.realtime ?? new RedisRealtimePublisher(publisherRedis as Redis, logger);
  const rateLimiter =
    options.rateLimiter ??
    (config.rateLimitEnabled
      ? new FailoverRateLimiter(new RedisRateLimiter(redis), new MemoryRateLimiter(), logger)
      : new NoopRateLimiter());
  const transport = options.emailTransport ?? createEmailTransport(config.email, logger);

  const deps: CoreDeps = {
    config,
    db: dbHandle.prisma,
    redis,
    logger,
    metrics,
    tracer: new SlowSpanTracer(logger, 1_000),
    realtime,
    queues: new Queues(bullConnection, options.queuePrefix),
    email: new EmailService(dbHandle.prisma, transport, logger, metrics),
    storage: new LocalDiskStorage(config.storage.localDir),
    search: new PostgresSearchProvider(dbHandle.prisma),
    rateLimiter,
    encryptor: new Encryptor(config.encryptionKeys),
    now: () => new Date(),
  };

  return {
    deps,
    dbHandle,
    bullConnection,
    shutdown: async () => {
      await deps.queues.close();
      await Promise.allSettled([redis.quit(), bullConnection.quit(), publisherRedis?.quit()]);
      await dbHandle.close();
    },
  };
}
