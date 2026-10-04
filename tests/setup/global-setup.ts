import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Redis } from 'ioredis';
import pg from 'pg';
import { TEST_ADMIN_URL, TEST_REDIS_BASE, TEST_TEMPLATE_DB, databaseUrl } from './env.js';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const MIGRATIONS = join(ROOT, 'packages/db/prisma/migrations');

/** Hash of all migration SQL: the template is rebuilt only when migrations change. */
function migrationsChecksum(): string {
  const h = createHash('sha256');
  for (const dir of readdirSync(MIGRATIONS).sort()) {
    try {
      h.update(dir).update(readFileSync(join(MIGRATIONS, dir, 'migration.sql')));
    } catch {
      /* migration_lock.toml etc. */
    }
  }
  return h.digest('hex').slice(0, 16);
}

/**
 * Builds (or reuses) a migrated template database. Workers clone it with
 * CREATE DATABASE ... TEMPLATE, which takes milliseconds, so every worker gets an
 * isolated, fully migrated database without re-running migrations.
 */
export default async function setup(): Promise<() => Promise<void>> {
  const admin = new pg.Client({ connectionString: TEST_ADMIN_URL });
  await admin.connect();
  const checksum = migrationsChecksum();
  const existing = await admin.query<{ comment: string | null }>(
    `SELECT shobj_description(oid, 'pg_database') AS comment FROM pg_database WHERE datname = $1`,
    [TEST_TEMPLATE_DB],
  );
  const upToDate = existing.rows[0]?.comment === `migrations:${checksum}`;
  // Every run starts from pristine worker databases (cloned from the template on first
  // use), so tests never see rows left behind by an earlier run.
  const workers = await admin.query<{ datname: string }>(
    `SELECT datname FROM pg_database WHERE datname LIKE 'nexus_test_w%'`,
  );
  for (const w of workers.rows)
    await admin.query(`DROP DATABASE IF EXISTS "${w.datname}" WITH (FORCE)`);
  if (!upToDate) {
    await admin.query(`DROP DATABASE IF EXISTS "${TEST_TEMPLATE_DB}" WITH (FORCE)`);
    await admin.query(`CREATE DATABASE "${TEST_TEMPLATE_DB}"`);
    const result = spawnSync(
      'pnpm',
      ['--filter', '@nexus/db', 'exec', 'prisma', 'migrate', 'deploy'],
      {
        cwd: ROOT,
        env: { ...process.env, DATABASE_URL: databaseUrl(TEST_TEMPLATE_DB) },
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    if (result.status !== 0) {
      throw new Error(`Template migration failed:\n${result.stdout}\n${result.stderr}`);
    }
    await admin.query(`COMMENT ON DATABASE "${TEST_TEMPLATE_DB}" IS 'migrations:${checksum}'`);
  }
  await admin.end();
  // Same for the per-worker Redis databases (10-15): queued jobs, rate-limit counters
  // and presence keys from an earlier run must not leak into this one.
  const redis = new Redis(TEST_REDIS_BASE, { lazyConnect: true, maxRetriesPerRequest: 1 });
  await redis.connect();
  try {
    for (let db = 10; db <= 15; db++) {
      await redis.select(db);
      await redis.flushdb();
    }
  } finally {
    redis.disconnect();
  }
  return async () => {
    /* Worker databases are left in place for post-mortem debugging; the next run drops them. */
  };
}
