import { parseArgs } from 'node:util';
import { createDb } from '../client.js';
import {
  DEFAULT_SEED_ANCHOR,
  DEMO_ACCOUNTS,
  DEMO_PASSWORD,
  isSeedSizeName,
  seedDatabase,
} from './index.js';

/**
 * Usage: pnpm db:seed [-- --size=small|medium|large] [--seed=nexus] [--anchor=2026-10-01|now] [--reset]
 *
 * Refuses to run against NODE_ENV=production unless --allow-production is passed,
 * and refuses to seed a non-empty database unless --reset is passed.
 */
async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      size: { type: 'string', default: 'small' },
      seed: { type: 'string', default: 'nexus' },
      anchor: { type: 'string' },
      reset: { type: 'boolean', default: false },
      'allow-production': { type: 'boolean', default: false },
    },
    allowPositionals: true,
  });
  const size = values.size ?? 'small';
  if (!isSeedSizeName(size)) throw new Error(`--size must be small, medium or large (got ${size})`);
  if (process.env['NODE_ENV'] === 'production' && !values['allow-production']) {
    throw new Error(
      'Refusing to seed with NODE_ENV=production (pass --allow-production to override).',
    );
  }
  const url = process.env['DATABASE_URL'];
  if (!url) throw new Error('DATABASE_URL is not set');
  const anchor =
    values.anchor === 'now'
      ? new Date(new Date().toISOString().slice(0, 10))
      : values.anchor
        ? new Date(values.anchor)
        : DEFAULT_SEED_ANCHOR;
  if (Number.isNaN(anchor.getTime()))
    throw new Error('--anchor must be a date (YYYY-MM-DD) or "now"');

  const db = createDb({
    url,
    poolMax: 4,
    statementTimeoutMs: 600_000,
    applicationName: 'nexus-seed',
  });
  try {
    const existing = await db.prisma.user.count();
    if (existing > 0 && !values.reset) {
      throw new Error(
        `Database already contains ${existing} users. Re-run with --reset to wipe and reseed.`,
      );
    }
    console.log(
      `Seeding ${size} dataset (seed="${values.seed}", anchor=${anchor.toISOString().slice(0, 10)})…`,
    );
    const started = Date.now();
    const counts = await seedDatabase(db.prisma, {
      size,
      seed: values.seed ?? 'nexus',
      anchor,
      reset: values.reset ?? false,
      log: (m) => console.log(m),
    });
    console.log(`Done in ${((Date.now() - started) / 1000).toFixed(1)}s:`, counts);
    console.log('\nDevelopment accounts (password: %s):', DEMO_PASSWORD);
    for (const a of DEMO_ACCOUNTS) console.log(`  ${a.role.padEnd(7)} ${a.email}`);
  } finally {
    await db.close();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
