import { defineConfig } from 'vite';

// Two builds from one source tree:
//   vite build               -> dist/       production, no test hooks
//   vite build --mode test   -> dist-test/  same game plus window.__hts (see src/testhooks)
// Relative base so the build runs from any static host or from a desktop wrapper.
export default defineConfig(({ mode }) => {
  const hooks = mode !== 'production';
  return {
    base: './',
    define: {
      __TEST_HOOKS__: JSON.stringify(hooks),
    },
    build: {
      outDir: mode === 'test' ? 'dist-test' : 'dist',
      target: 'es2022',
      sourcemap: mode === 'test',
      chunkSizeWarningLimit: 1500,
      reportCompressedSize: true,
    },
    worker: { format: 'es' as const },
    server: { port: 5173, strictPort: true, host: '127.0.0.1' },
    preview: { port: mode === 'test' ? 4317 : 4318, strictPort: true, host: '127.0.0.1' },
  };
});
