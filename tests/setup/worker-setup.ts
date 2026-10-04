import pg from 'pg';
import {
  TEST_ADMIN_URL,
  TEST_TEMPLATE_DB,
  databaseUrl,
  workerDatabaseName,
  workerRedisUrl,
} from './env.js';

/**
 * Runs in each worker before its test files: ensures the worker's database exists
 * (cloned from the migrated template) and points DATABASE_URL at it.
 */
const dbName = workerDatabaseName();
const admin = new pg.Client({ connectionString: TEST_ADMIN_URL });
await admin.connect();
try {
  const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
  if (exists.rowCount === 0) {
    try {
      await admin.query(`CREATE DATABASE "${dbName}" TEMPLATE "${TEST_TEMPLATE_DB}"`);
    } catch (err) {
      // Another file in the same worker may have created it concurrently.
      if (!String(err).includes('already exists')) throw err;
    }
  }
} finally {
  await admin.end();
}
process.env['DATABASE_URL'] = databaseUrl(dbName);
process.env['REDIS_URL'] = workerRedisUrl();
process.env['NODE_ENV'] = 'test';
