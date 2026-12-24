import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The page is opened from a folder nobody knows beforehand: every path is relative.
  base: './',
  // Not inside node_modules, which all worktrees share.
  cacheDir: '.cache/vite',
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  // node_modules may be a link to the main checkout, outside this folder.
  server: { host: '127.0.0.1', fs: { strict: false } },
  worker: { format: 'es' },
  build: {
    target: 'es2023',
    // Files stay files: the viewer serves them by type, and nothing is hidden in data addresses.
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/ },
            { name: 'physics', test: /node_modules[\\/]@dimforge[\\/]/ },
            { name: 'interface', test: /node_modules[\\/](preact|@preact)[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    // Tests of the game are .ts; tests of the tools need Node and are .mjs.
    include: ['tests/**/*.test.{ts,tsx,mjs}'],
    environment: 'node',
    // Generous: several of us share the machine, and a slow minute is no mistake.
    testTimeout: 90_000,
    hookTimeout: 90_000,
  },
});
