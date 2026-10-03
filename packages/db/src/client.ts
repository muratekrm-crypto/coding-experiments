import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { PrismaClient } from './generated/prisma/client.js';

/**
 * Fields that must never leave the data layer by accident. They are omitted from every
 * query result unless a caller opts in explicitly with `omit: { field: false }` (or a
 * `select`), which makes reading a password hash or an encrypted secret a visible,
 * reviewable decision.
 */
export const DEFAULT_OMIT = {
  user: { passwordHash: true },
  webhookEndpoint: { secretEncrypted: true },
  integration: { credentialsEncrypted: true, inboundSecretEncrypted: true },
  document: { ydocState: true },
  documentVersion: { ydocState: true },
} as const;

export type Db = PrismaClient<never, typeof DEFAULT_OMIT>;

/** A Prisma interactive-transaction client with the same omit configuration. */
export type Tx = Parameters<Parameters<Db['$transaction']>[0]>[0];

/** Anything that can run queries: the root client or a transaction client. */
export type DbOrTx = Db | Tx;

export interface QueryEvent {
  query: string;
  params: string;
  durationMs: number;
}

export interface CreateDbOptions {
  url: string;
  /** Max pooled connections for this process (default 10). */
  poolMax?: number;
  /** Server-side statement timeout (default 15s) — protects against runaway queries. */
  statementTimeoutMs?: number;
  /** Fail fast when the pool cannot provide a connection (default 5s). */
  connectionTimeoutMs?: number;
  applicationName?: string;
  onQuery?: (event: QueryEvent) => void;
  onPoolError?: (err: Error) => void;
  onWarn?: (message: string) => void;
}

export interface DbHandle {
  prisma: Db;
  pool: pg.Pool;
  close: () => Promise<void>;
}

// `date` columns must come back as plain YYYY-MM-DD strings when queried through raw
// pg (Prisma maps them itself); never let node-postgres shift them through local time.
pg.types.setTypeParser(pg.types.builtins.DATE, (v: string) => v);

export function createDb(options: CreateDbOptions): DbHandle {
  const pool = new pg.Pool({
    connectionString: options.url,
    max: options.poolMax ?? 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: options.connectionTimeoutMs ?? 5_000,
    statement_timeout: options.statementTimeoutMs ?? 15_000,
    application_name: options.applicationName ?? 'nexus',
  });
  const onPoolError = options.onPoolError ?? (() => undefined);
  pool.on('error', onPoolError);

  const adapter = new PrismaPg(pool, { disposeExternalPool: true, onPoolError });
  const prisma = new PrismaClient({
    adapter,
    omit: DEFAULT_OMIT,
    log: [
      { emit: 'event', level: 'query' },
      { emit: 'event', level: 'warn' },
    ],
    transactionOptions: { maxWait: 5_000, timeout: 15_000 },
  }) as unknown as Db;

  const raw = prisma as unknown as {
    $on(event: 'query', cb: (e: { query: string; params: string; duration: number }) => void): void;
    $on(event: 'warn', cb: (e: { message: string }) => void): void;
  };
  if (options.onQuery) {
    const onQuery = options.onQuery;
    raw.$on('query', (e) => onQuery({ query: e.query, params: e.params, durationMs: e.duration }));
  }
  if (options.onWarn) {
    const onWarn = options.onWarn;
    raw.$on('warn', (e) => onWarn(e.message));
  }

  return {
    prisma,
    pool,
    close: async () => {
      await prisma.$disconnect();
    },
  };
}
