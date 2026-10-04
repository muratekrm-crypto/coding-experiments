import { cloneForWorker, checkoutHash } from './db';
import { configurePasswordHashing } from '../../src/lib/password';

/**
 * Per-process setup: clone the migrated template into a private database (once per process)
 * and namespace Redis keys. Databases are dropped by the global teardown.
 */
// One database per test process: Vitest forks a fresh process per test file (isolation), and
// pool ids are reused across processes, so the pid is the only collision-free key.
const procKey = String(process.pid);
if (process.env.NEXUS_TEST_DB_PID !== procKey) {
  process.env.DATABASE_URL = await cloneForWorker(procKey);
  process.env.NEXUS_TEST_DB_PID = procKey;
}
process.env.REDIS_KEY_PREFIX = `nexus:test:${checkoutHash}:${procKey}:`;

// Argon2 at production cost makes auth-heavy suites slow; tests use a cheap profile.
configurePasswordHashing({ memoryCost: 1024, timeCost: 1 });
