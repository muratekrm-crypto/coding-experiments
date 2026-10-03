import { cpSync } from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'tsup';

/**
 * Production bundle: workspace packages (@nexus/*) are inlined; third-party dependencies stay
 * external and are installed with `pnpm deploy --prod`. SQL migrations are copied next to the
 * bundle so the image can migrate without the source tree.
 */
export default defineConfig({
  entry: {
    main: 'src/main.ts',
    worker: 'src/worker.ts',
    migrate: 'src/migrate-cli.ts',
    seed: 'src/seed-cli.ts',
  },
  format: ['esm'],
  platform: 'node',
  target: 'node22',
  outDir: 'dist',
  sourcemap: true,
  clean: true,
  splitting: true,
  noExternal: [/^@nexus\//],
  onSuccess: async () => {
    cpSync(
      path.resolve(import.meta.dirname, '../../packages/db/migrations'),
      path.resolve(import.meta.dirname, 'migrations'),
      { recursive: true },
    );
  },
});
