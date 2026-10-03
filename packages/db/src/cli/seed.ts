import { createDb } from '../client';
import { seed, SEED_SIZES, type SeedSize } from '../seed';
import { resetDatabase } from '../reset';

/**
 * Usage: pnpm db:seed [--size small|medium|large] [--reset] [--seed <n>]
 * The large (benchmark) dataset is opt-in and takes a minute or two.
 */
function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
const size = (arg('size') ?? 'small') as SeedSize;
if (!(size in SEED_SIZES))
  throw new Error(`Unknown size "${size}" (expected ${Object.keys(SEED_SIZES).join(', ')})`);
if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to seed a production environment.');
  process.exit(1);
}
if (process.argv.includes('--reset')) {
  console.log('Resetting database…');
  await resetDatabase(url);
}
const { db, pool } = createDb({ url, max: 4, statementTimeoutMs: 300_000 });
try {
  const result = await seed(db, {
    size,
    seed: arg('seed') ? Number(arg('seed')) : undefined,
    log: (m) => console.log(m),
  });
  console.log(`Seeded in ${(result.durationMs / 1000).toFixed(1)}s`, result.counts);
  console.log(
    'Demo accounts: owner|admin|member|guest|viewer@nexus.test — password: nexus-demo-password',
  );
} finally {
  await pool.end();
}
