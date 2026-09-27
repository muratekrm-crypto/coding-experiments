import { defineConfig } from 'vite';

// base './' so the production build works from any sub-path (static hosting, artifacts).
export default defineConfig({
  base: './',
  server: { host: '127.0.0.1' },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
    assetsInlineLimit: 0,
  },
});
