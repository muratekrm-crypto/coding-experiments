import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema';

export type Schema = typeof schema;
export type Database = NodePgDatabase<Schema>;
/** A transaction handle; services accept `Executor` so they can join an outer transaction. */
export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];
export type Executor = Database | Transaction;

export interface CreateDbOptions {
  url: string;
  /** Max pool size per process. Keep (instances × max) below Postgres max_connections. */
  max?: number;
  /** Abort statements running longer than this (ms). Protects the pool from runaway queries. */
  statementTimeoutMs?: number;
  applicationName?: string;
  /** Called with each SQL statement (development query logging). */
  onQuery?: (sql: string, params: unknown[]) => void;
}

// Return int8 (bigint, count(*)) as JS numbers: our bigints (message seq, sizes) stay < 2^53.
pg.types.setTypeParser(20, (v) => Number(v));

export function createDb(options: CreateDbOptions): { db: Database; pool: pg.Pool } {
  const pool = new pg.Pool({
    connectionString: options.url,
    max: options.max ?? 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    application_name: options.applicationName ?? 'nexus',
    statement_timeout: options.statementTimeoutMs ?? 15_000,
  });
  // A broken idle client must not crash the process; the pool discards it.
  pool.on('error', () => undefined);
  const db = drizzle(pool, {
    schema,
    logger: options.onQuery
      ? { logQuery: (query, params) => options.onQuery?.(query, params) }
      : false,
  });
  return { db, pool };
}
