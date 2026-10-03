import type { Redis } from 'ioredis';
import type pg from 'pg';
import type { Database, Executor } from '@nexus/db';
import type { Env } from './config/env';
import type { EmailService } from './email/service';
import type { QueueClient } from './jobs/queues';
import type { SecretBox } from './lib/crypto';
import type { JwtService } from './lib/jwt';
import type { Logger } from './lib/logger';
import type { Metrics } from './lib/metrics';
import type { RateLimiter } from './lib/rate-limit';
import type { RealtimePublisher } from './realtime/publisher';
import type { SearchProvider } from './search/provider';
import type { StorageDriver } from './storage/driver';

export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };

/**
 * Process-wide dependencies. Created once in main.ts / worker.ts (and per test suite), passed
 * explicitly to route handlers and services — no hidden singletons.
 */
export interface AppContext {
  env: Env;
  db: Database;
  pool: pg.Pool;
  redis: Redis;
  logger: Logger;
  metrics: Metrics;
  rateLimiter: RateLimiter;
  jwt: JwtService;
  secretBox: SecretBox;
  realtime: RealtimePublisher;
  queues: QueueClient;
  email: EmailService;
  storage: StorageDriver;
  search: SearchProvider;
  clock: Clock;
}

/** Side effects that must only happen after the surrounding transaction commits. */
export interface AfterCommit {
  afterCommit(fn: () => Promise<void> | void): void;
}

/**
 * Run `fn` in a database transaction. Callbacks registered through `afterCommit` (realtime
 * publishes, queue nudges) run only if the transaction committed, and their failures are
 * logged rather than propagated — the state change already happened.
 */
export async function inTransaction<T>(
  ctx: Pick<AppContext, 'db' | 'logger'>,
  fn: (tx: Executor, hooks: AfterCommit) => Promise<T>,
  options?: { isolationLevel?: 'read committed' | 'repeatable read' | 'serializable' },
): Promise<T> {
  const callbacks: Array<() => Promise<void> | void> = [];
  const hooks: AfterCommit = { afterCommit: (cb) => void callbacks.push(cb) };
  const result = await ctx.db.transaction((tx) => fn(tx, hooks), options);
  for (const cb of callbacks) {
    try {
      await cb();
    } catch (err) {
      ctx.logger.warn({ err }, 'after-commit hook failed');
    }
  }
  return result;
}
