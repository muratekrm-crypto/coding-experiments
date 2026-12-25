import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: { __TEST_HOOKS__: 'true', __TRIAL__: 'false' },
  test: {
    environment: 'node',
    include: ['tests/rules/**/*.test.ts', 'tests/content/**/*.test.ts', 'tests/sound/**/*.test.ts', 'tests/tools/**/*.test.ts', 'tests/budgets/**/*.test.ts', 'tests/game/**/*.test.ts'],
    // to end a test that hangs, and nothing else: the longest take about a minute alone and three times that on a busy
    // machine (how long the game's own work takes is measured by tests/budgets)
    testTimeout: 300_000,
    hookTimeout: 300_000,
    pool: 'forks',
  },
});
