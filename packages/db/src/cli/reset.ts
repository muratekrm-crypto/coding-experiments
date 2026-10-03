import pg from 'pg';
import { runMigrations } from '../migrate';

/** Drop every NEXUS object in the target database and re-apply all migrations. Development only. */
export async function resetDatabase(url: string): Promise<void> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('DROP SCHEMA IF EXISTS public CASCADE');
    await client.query('DROP SCHEMA IF EXISTS drizzle CASCADE');
    await client.query('CREATE SCHEMA public');
  } finally {
    await client.end();
  }
  await runMigrations(url);
}

const isMain = process.argv[1]?.endsWith('reset.ts');
if (isMain) {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  if (process.env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
    console.error('Refusing to reset a production database (pass --force if you really mean it).');
    process.exit(1);
  }
  await resetDatabase(url);
  console.log('Database reset and migrated.');
}
