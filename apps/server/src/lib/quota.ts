import type { Executor } from '@nexus/db';
import { count, sql, type SQL } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import { AppError } from './errors';

/**
 * Serializes creators within one quota scope (e.g. `teams` of an organization) until the
 * transaction ends, so a count followed by an insert cannot be raced past the limit.
 */
export async function lockQuotaScope(tx: Executor, scope: string, id: string): Promise<void> {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${`quota:${scope}:${id}`}, 0))`,
  );
}

/**
 * Refuses (422, `details.reason = 'quota_exceeded'`) when the rows of `table` matching `where`
 * already number `max`. Call it under a lock that serializes creators in the same scope
 * (`lockQuotaScope`, an advisory namespace lock, or the parent row `FOR UPDATE`).
 */
export async function assertQuota(
  tx: Executor,
  table: PgTable,
  where: SQL | undefined,
  max: number,
  what: string,
): Promise<void> {
  const [row] = await tx.select({ n: count() }).from(table).where(where);
  if (Number(row?.n ?? 0) >= max) {
    throw new AppError('unprocessable', `Limit reached: at most ${max} ${what}`, {
      reason: 'quota_exceeded',
      limit: max,
    });
  }
}
