import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runMigrations } from '@nexus/db';

/**
 * Production migration entrypoint (bundled to dist/migrate.js). Migrations ship next to the
 * bundle in ../migrations (copied at build time); MIGRATIONS_DIR overrides the location.
 * Safe to run concurrently from several containers (advisory lock in runMigrations).
 */
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is required');
  process.exit(78);
}
const dir =
  process.env.MIGRATIONS_DIR ??
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../migrations');
const started = Date.now();
await runMigrations(url, dir);
console.warn(`migrations applied from ${dir} in ${Date.now() - started}ms`);
