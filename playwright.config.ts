import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run against real processes: API, worker and web (dev server locally,
 * production build when E2E_SERVER_MODE=prod) on dedicated ports with a dedicated database
 * (`nexus_e2e`, reset by e2e/prepare-db.ts before the run).
 */
const API_PORT = Number(process.env.E2E_API_PORT ?? 4100);
const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 3100);
const prod = process.env.E2E_SERVER_MODE === 'prod';
const DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? 'postgres://nexus:nexus@localhost:5432/nexus_e2e';

const serverEnv = {
  NODE_ENV: 'test',
  LOG_LEVEL: 'warn',
  PORT: String(API_PORT),
  WORKER_HEALTH_PORT: String(API_PORT + 1),
  DATABASE_URL,
  REDIS_URL: process.env.REDIS_URL ?? 'redis://localhost:6379',
  REDIS_KEY_PREFIX: process.env.E2E_REDIS_PREFIX ?? 'nexus:e2e:',
  APP_URL: `http://localhost:${WEB_PORT}`,
  API_PUBLIC_URL: `http://localhost:${API_PORT}`,
  JWT_SECRET: 'e2e-jwt-secret-e2e-jwt-secret-0123456789',
  ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  EMAIL_PROVIDER: 'dev',
  DEV_ROUTES: 'true',
  OAUTH_DEV_PROVIDER: 'true',
  WEBHOOKS_ALLOW_PRIVATE_URLS: 'true',
  RATE_LIMIT_ENABLED: 'false',
  STORAGE_LOCAL_DIR: './.e2e-storage',
};

export default defineConfig({
  testDir: './e2e/tests',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: prod
        ? 'node apps/server/dist/main.js'
        : 'pnpm --filter @nexus/server exec tsx src/main.ts',
      url: `http://localhost:${API_PORT}/ready`,
      env: serverEnv,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: prod
        ? 'node apps/server/dist/worker.js'
        : 'pnpm --filter @nexus/server exec tsx src/worker.ts',
      url: `http://localhost:${API_PORT + 1}/health`,
      env: serverEnv,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: prod
        ? `pnpm --filter @nexus/web exec next start --port ${WEB_PORT}`
        : `pnpm --filter @nexus/web exec next dev --port ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}/login`,
      env: {
        API_INTERNAL_URL: `http://localhost:${API_PORT}`,
        API_PUBLIC_URL: `http://localhost:${API_PORT}`,
        NEXT_TELEMETRY_DISABLED: '1',
      },
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
