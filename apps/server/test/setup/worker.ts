import { cloneForWorker, checkoutHash } from './db';
import { configurePasswordHashing } from '../../src/lib/password';

/**
 * Per-worker setup (runs before each test file in the worker, but the database clone happens
 * only once per worker thanks to the env guard).
 */
const poolId = process.env.VITEST_POOL_ID ?? '0';
if (!process.env.NEXUS_TEST_DB_READY) {
  process.env.DATABASE_URL = await cloneForWorker(poolId);
  process.env.NEXUS_TEST_DB_READY = '1';
}
process.env.REDIS_KEY_PREFIX = `nexus:test:${checkoutHash}:${poolId}:`;

// Argon2 at production cost makes auth-heavy suites slow; tests use a cheap profile.
configurePasswordHashing({ memoryCost: 1024, timeCost: 1 });
