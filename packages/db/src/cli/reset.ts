import { resetDatabase } from '../reset';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
if (process.env.NODE_ENV === 'production' && !process.argv.includes('--force')) {
  console.error('Refusing to reset a production database (pass --force if you really mean it).');
  process.exit(1);
}
await resetDatabase(url);
console.log('Database reset and migrated.');
