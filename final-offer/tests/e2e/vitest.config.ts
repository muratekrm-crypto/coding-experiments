import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

// These open the built page in Chromium, so they are not part of `npm run check`.
export default defineConfig({
  test: { root: resolve(import.meta.dirname, '../..'), include: ['tests/e2e/*.e2e.mjs'], testTimeout: 60_000 },
})
