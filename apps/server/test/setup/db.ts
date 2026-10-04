import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { MIGRATIONS_DIR, runMigrations } from '@nexus/db';

/**
 * Test database strategy:
 *  - One *template* database per (checkout, migration set), built once by global setup.
 *  - Each Vitest worker clones the template (CREATE DATABASE … TEMPLATE …, ~100ms) so test
 *    files in different workers never share state, and parallel checkouts (git worktrees)
 *    never collide.
 *  - Tests isolate further by creating their own users/orgs (tenancy makes that natural).
 */
export const ADMIN_URL =
  process.env.TEST_DATABASE_ADMIN_URL ?? 'postgres://nexus:nexus@localhost:5432/postgres';

function migrationsHash(): string {
  const h = createHash('sha256');
  for (const f of readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    h.update(f).update(readFileSync(path.join(MIGRATIONS_DIR, f)));
  }
  return h.digest('hex').slice(0, 10);
}

export const checkoutHash = createHash('sha256')
  .update(path.resolve(import.meta.dirname, '../..'))
  .digest('hex')
  .slice(0, 8);
export const templateName = () => `nexus_tpl_${checkoutHash}_${migrationsHash()}`;
export const workerDbName = (poolId: string) => `nexus_test_${checkoutHash}_${poolId}`;

export function urlFor(dbName: string): string {
  const u = new URL(ADMIN_URL);
  u.pathname = `/${dbName}`;
  return u.toString();
}

async function withAdmin<T>(fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: ADMIN_URL });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

export async function ensureTemplate(): Promise<string> {
  const name = templateName();
  const exists = await withAdmin(
    async (c) =>
      (await c.query('SELECT 1 FROM pg_database WHERE datname = $1', [name])).rowCount! > 0,
  );
  if (exists) return name;
  // Build under a temporary name, then rename: concurrent setups never see a half-migrated template.
  const building = `${name}_b${process.pid}`;
  await withAdmin((c) => c.query(`DROP DATABASE IF EXISTS "${building}"`));
  await withAdmin((c) => c.query(`CREATE DATABASE "${building}"`));
  await runMigrations(urlFor(building));
  await withAdmin(async (c) => {
    try {
      await c.query(`ALTER DATABASE "${building}" RENAME TO "${name}"`);
    } catch {
      await c.query(`DROP DATABASE IF EXISTS "${building}"`); // another process won the race
    }
    // Drop stale templates of this checkout (older migration sets).
    const stale = await c.query(
      `SELECT datname FROM pg_database WHERE datname LIKE $1 AND datname <> $2`,
      [`nexus_tpl_${checkoutHash}_%`, name],
    );
    for (const r of stale.rows as Array<{ datname: string }>)
      await c.query(`DROP DATABASE IF EXISTS "${r.datname}" WITH (FORCE)`);
  });
  return name;
}

export async function cloneForWorker(poolId: string): Promise<string> {
  const template = templateName();
  const name = workerDbName(poolId);
  await withAdmin(async (c) => {
    await c.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await c.query(`CREATE DATABASE "${name}" TEMPLATE "${template}"`);
  });
  return urlFor(name);
}

/** Remove every per-process test database of this checkout (run before and after a test run). */
export async function dropWorkerDatabases(): Promise<void> {
  await withAdmin(async (c) => {
    const rows = await c.query(`SELECT datname FROM pg_database WHERE datname LIKE $1`, [
      `nexus_test_${checkoutHash}_%`,
    ]);
    for (const r of rows.rows as Array<{ datname: string }>) {
      await c.query(`DROP DATABASE IF EXISTS "${r.datname}" WITH (FORCE)`);
    }
  });
}
