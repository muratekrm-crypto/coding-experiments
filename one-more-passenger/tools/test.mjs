// Runs the unit tests: every *.test.ts under src/, tests/ and tools/, bundled by esbuild, on node:test.
//   node tools/test.mjs [part of a path ...]     e.g. npm test -- rng spring
import { spawnSync } from 'node:child_process';
import { globSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import * as esbuild from 'esbuild';
import { LOADERS, ROOT } from './build.mjs';

const filters = process.argv.slice(2);
const files = globSync(['src/**/*.test.ts', 'tests/**/*.test.ts', 'tools/**/*.test.ts'], { cwd: ROOT })
  .filter((f) => filters.length === 0 || filters.some((x) => f.includes(x)))
  .sort();
if (files.length === 0) {
  console.error('No tests found');
  process.exit(1);
}

// Own folder per run, so that two agents can test at the same time. Inside the project, so that packages resolve.
const outdir = join(ROOT, '.cache', `tests-${process.pid}`);
let status = 1;
try {
  await esbuild.build({
    absWorkingDir: ROOT, entryPoints: files, outdir, outbase: ROOT, outExtension: { '.js': '.mjs' }, bundle: true,
    platform: 'node', format: 'esm', target: 'node22', packages: 'external', sourcemap: 'inline', loader: LOADERS, logLevel: 'warning',
  });
  const built = files.map((f) => join(outdir, f.replace(/\.ts$/, '.mjs')));
  status = spawnSync(process.execPath, ['--enable-source-maps', '--test', '--test-reporter=dot', ...built], { stdio: 'inherit' }).status ?? 1;
  console.log(status === 0 ? `Tests passed (${files.length} files)` : 'Tests FAILED');
} catch (e) {
  if (!e.errors) throw e;
} finally {
  rmSync(outdir, { recursive: true, force: true });
}
process.exit(status);
