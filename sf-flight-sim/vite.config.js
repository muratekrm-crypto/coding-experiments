import { defineConfig } from 'vite';

// base './' so builds work from any sub-path (static hosting, claude.ai artifacts).
// HMR is OFF by default: many agents run dev servers on the same tree, and live reloads would
// interrupt their headless captures. Set HMR=1 to enable it for interactive work.
const hmr = process.env.HMR === '1';

export default defineConfig({
  base: './',
  server: { host: '127.0.0.1', hmr: hmr ? undefined : false },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 3000,
    assetsInlineLimit: 0,
  },
  worker: { format: 'es' },
});
