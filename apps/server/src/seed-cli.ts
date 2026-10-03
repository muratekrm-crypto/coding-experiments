import { createDb, seed, SEED_SIZES, type SeedSize } from '@nexus/db';

/**
 * Demo-data entrypoint for container deployments: `node dist/seed.js --size small`.
 * Refuses to run when NODE_ENV=production (the compose "seed" service overrides it explicitly,
 * since it is an opt-in demo tool) and refuses to seed a non-empty database.
 */
const i = process.argv.indexOf('--size');
const size = (i >= 0 ? process.argv[i + 1] : 'small') as SeedSize;
if (!(size in SEED_SIZES)) {
  console.error(`Unknown size ${size}`);
  process.exit(64);
}
if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to seed with NODE_ENV=production');
  process.exit(1);
}
const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is required');
  process.exit(78);
}
const { db, pool } = createDb({ url, max: 4, statementTimeoutMs: 300_000 });
try {
  const result = await seed(db, { size, log: (m) => console.warn(m) });
  console.warn(`seeded (${size}) in ${result.durationMs}ms`, result.counts);
} finally {
  await pool.end();
}
