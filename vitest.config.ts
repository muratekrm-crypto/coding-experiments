import { createRequire } from 'node:module';
import { defineConfig } from 'vitest/config';

// graphql@16 has no `exports` map: Node loads its CommonJS build, while Vite would pick
// the `module` (ESM) build for our sources — two realms, and graphql-js rejects schema
// objects from the other one. Pin every import to the build Node itself uses.
const graphqlEntry = createRequire(new URL('./apps/api/package.json', import.meta.url)).resolve(
  'graphql',
);
const sharedResolve = { alias: [{ find: /^graphql$/, replacement: graphqlEntry }] };

/**
 * Test layout:
 *  - unit:        pure logic, no I/O. `*.test.ts` under packages/<pkg>/test and apps/<app>/test/unit.
 *  - integration: real PostgreSQL + Redis (`*.int.test.ts`). Each worker gets its own
 *                 database cloned from a migrated template (see tests/setup/global-setup.ts).
 *  - web:         React component tests in jsdom.
 * E2E (Playwright) lives in tests/e2e and runs separately.
 */
export default defineConfig({
  test: {
    projects: [
      {
        resolve: sharedResolve,
        test: {
          name: 'unit',
          include: ['packages/*/test/**/*.test.ts', 'apps/*/test/unit/**/*.test.ts'],
          exclude: ['**/*.int.test.ts', '**/node_modules/**'],
          environment: 'node',
        },
      },
      {
        resolve: sharedResolve,
        test: {
          name: 'integration',
          include: ['packages/*/test/**/*.int.test.ts', 'apps/*/test/**/*.int.test.ts'],
          exclude: ['**/node_modules/**'],
          environment: 'node',
          globalSetup: ['./tests/setup/global-setup.ts'],
          setupFiles: ['./tests/setup/worker-setup.ts'],
          testTimeout: 30_000,
          hookTimeout: 120_000,
          maxWorkers: 4,
        },
      },
      {
        test: {
          name: 'web',
          include: ['apps/web/test/**/*.test.tsx', 'apps/web/test/**/*.test.ts'],
          exclude: ['**/node_modules/**'],
          environment: 'jsdom',
          setupFiles: ['./apps/web/test/setup.ts'],
        },
        resolve: {
          alias: { '@': new URL('./apps/web/src', import.meta.url).pathname },
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.ts', 'apps/*/src/**/*.ts', 'apps/web/src/**/*.tsx'],
      exclude: ['**/generated/**', '**/*.d.ts'],
      reporter: ['text-summary', 'html', 'json-summary'],
      reportsDirectory: 'reports/coverage',
    },
  },
});
