import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['src/**/*.test.ts'],
          environment: 'node',
          sequence: { groupOrder: 0 },
        },
      },
      {
        test: {
          name: 'integration',
          include: ['test/**/*.test.ts'],
          environment: 'node',
          globalSetup: ['test/setup/global.ts'],
          setupFiles: ['test/setup/worker.ts'],
          testTimeout: 20_000,
          hookTimeout: 30_000,
          pool: 'forks',
          maxWorkers: 4,
          // Different worker limits than the unit project require a separate group.
          sequence: { groupOrder: 1 },
          env: {
            NODE_ENV: 'test',
            LOG_LEVEL: 'silent',
            JWT_SECRET: 'test-jwt-secret-test-jwt-secret-0123456789',
            ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
            REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379',
            APP_URL: 'http://localhost:3000',
            API_PUBLIC_URL: 'http://localhost:4000',
            OAUTH_DEV_PROVIDER: 'true',
            WEBHOOKS_ALLOW_PRIVATE_URLS: 'true',
            STORAGE_LOCAL_DIR: './.test-storage',
          },
        },
      },
    ],
  },
});
