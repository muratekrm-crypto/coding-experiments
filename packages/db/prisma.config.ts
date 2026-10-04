import { defineConfig } from 'prisma/config';

/**
 * Prisma 7 configuration. Environment variables are not loaded automatically;
 * DATABASE_URL comes from the process environment (see .env.example / docker-compose).
 * `prisma generate` does not need a database, so a placeholder keeps it working offline.
 */
export default defineConfig({
  schema: 'prisma/schema',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx src/seed/cli.ts',
  },
  datasource: {
    url:
      process.env['DATABASE_URL'] ??
      'postgresql://placeholder:placeholder@localhost:5432/placeholder',
  },
});
