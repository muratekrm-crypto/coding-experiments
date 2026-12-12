import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: { __TEST_HOOKS__: 'true' },
  test: {
    environment: 'node',
    include: ['tests/rules/**/*.test.ts', 'tests/content/**/*.test.ts', 'tests/sound/**/*.test.ts', 'tests/tools/**/*.test.ts', 'tests/budgets/**/*.test.ts', 'tests/game/**/*.test.ts'],
    testTimeout: 120_000,
    hookTimeout: 120_000,
    pool: 'forks',
  },
});
