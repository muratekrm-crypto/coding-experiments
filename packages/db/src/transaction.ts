import type { Db, Tx } from './client.js';
import { isRetryableTransactionError } from './errors.js';
import type { Prisma } from './generated/prisma/client.js';

export interface TransactionOptions {
  isolationLevel?: Prisma.TransactionIsolationLevel;
  /** Retries for serialization failures / deadlocks (default 3). */
  maxRetries?: number;
  timeoutMs?: number;
}

/**
 * Runs `fn` in an interactive transaction, retrying on serialization failures and
 * deadlocks with jittered backoff. `fn` must be safe to re-run (no external side
 * effects inside the transaction — side effects go through the outbox).
 */
export async function withTransaction<T>(
  prisma: Db,
  fn: (tx: Tx) => Promise<T>,
  options: TransactionOptions = {},
): Promise<T> {
  const maxRetries = options.maxRetries ?? 3;
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(fn, {
        ...(options.isolationLevel ? { isolationLevel: options.isolationLevel } : {}),
        timeout: options.timeoutMs ?? 15_000,
        maxWait: 5_000,
      });
    } catch (err) {
      if (attempt >= maxRetries || !isRetryableTransactionError(err)) throw err;
      const delay = Math.min(200, 10 * 2 ** attempt) * (0.5 + Math.random());
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

/** Acquires a transaction-scoped advisory lock keyed by a string (released at commit). */
export async function advisoryXactLock(tx: Tx, key: string): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
}
