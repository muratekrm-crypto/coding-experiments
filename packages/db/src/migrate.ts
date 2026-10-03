import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

export const MIGRATIONS_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../migrations',
);

/**
 * Apply all pending migrations. Uses a Postgres advisory lock so concurrently starting
 * instances (e.g. several containers running `migrate` on deploy) serialize safely.
 */
export async function runMigrations(
  url: string,
  migrationsFolder: string = MIGRATIONS_DIR,
): Promise<void> {
  const client = new pg.Client({ connectionString: url, application_name: 'nexus-migrate' });
  await client.connect();
  try {
    await client.query('SELECT pg_advisory_lock(727274)');
    await migrate(drizzle(client), { migrationsFolder });
  } finally {
    await client.query('SELECT pg_advisory_unlock(727274)').catch(() => undefined);
    await client.end();
  }
}
