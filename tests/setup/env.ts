/**
 * Shared test environment resolution. Integration tests need PostgreSQL and Redis;
 * defaults match docker-compose / the local dev setup and can be overridden.
 */
export const TEST_ADMIN_URL =
  process.env['TEST_DATABASE_ADMIN_URL'] ?? 'postgresql://nexus:nexus@localhost:5432/postgres';
export const TEST_TEMPLATE_DB = process.env['TEST_TEMPLATE_DB'] ?? 'nexus_test_template';
export const TEST_REDIS_BASE = process.env['TEST_REDIS_URL'] ?? 'redis://localhost:6379';

export function databaseUrl(dbName: string): string {
  const url = new URL(TEST_ADMIN_URL);
  url.pathname = `/${dbName}`;
  return url.toString();
}

export function workerDatabaseName(): string {
  const worker = process.env['VITEST_POOL_ID'] ?? process.env['VITEST_WORKER_ID'] ?? '1';
  return `nexus_test_w${worker}`;
}

/** Each worker uses its own Redis logical database (10-15) so keys never collide. */
export function workerRedisUrl(): string {
  const worker = Number(process.env['VITEST_POOL_ID'] ?? process.env['VITEST_WORKER_ID'] ?? '1');
  const url = new URL(TEST_REDIS_BASE);
  url.pathname = `/${10 + (worker % 6)}`;
  return url.toString();
}
