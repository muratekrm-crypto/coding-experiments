import { cpus } from 'node:os';
import { defineConfig } from '@playwright/test';

// Browser tests run against built bundles served by `vite preview`:
//   port 4317: the test build (dist-test/, has window.__hts)
//   port 4318: the production build (dist/, must not have it)
// The default project uses the lightweight headless shell. Tests that need
// relative mouse movement under pointer lock are named *.lock.spec.ts and run
// in full Chromium's new headless mode (see the field notes in docs/SPEC.md).
// Each browser draws WebGL in software here and keeps about two cores busy (the
// page and the renderer), so the workers are half the cores: more only makes
// every test slower (D88).
export default defineConfig({
  testDir: 'tests/e2e',
  // the reference player's shift, played once for all the pages of a whole run (HTS_PLAY_ONCE=1)
  globalSetup: './tests/e2e/played.ts',
  outputDir: 'test-results',
  timeout: 240_000,
  expect: { timeout: 20_000 },
  fullyParallel: true,
  workers: Math.max(1, Math.floor(cpus().length / 2)),
  retries: 0,
  forbidOnly: true,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4317/',
    viewport: { width: 1280, height: 800 },
    locale: 'en-US',
    trace: 'off',
    video: 'off',
    screenshot: 'off',
  },
  projects: [
    { name: 'shell', testIgnore: /.*\.lock\.spec\.ts/ },
    { name: 'chromium', testMatch: /.*\.lock\.spec\.ts/, use: { channel: 'chromium' } },
  ],
  // --bypass-lock: Vite's duplicate-server lock takes a preview server killed by
  // the run before for a live one until the container's init reaps it, and
  // fails the next run; the strict ports already rule out a second server.
  webServer: [
    { command: 'npx vite preview --mode test --bypass-lock', url: 'http://127.0.0.1:4317/', reuseExistingServer: true, timeout: 60_000 },
    { command: 'npx vite preview --bypass-lock', url: 'http://127.0.0.1:4318/', reuseExistingServer: true, timeout: 60_000 },
  ],
});
