// Lets the bots play and says whether the pace is right.
//   node tools/bots/report.mjs [--act 1] [--seeds 8] [--bots average,expert] [--strict]      --help for the rest
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import * as esbuild from 'esbuild';
import { ROOT } from '../build.mjs';

const dir = join(ROOT, '.cache', `bots-${process.pid}`);
try {
  const outfile = join(dir, 'main.mjs');
  await esbuild.build({
    absWorkingDir: ROOT, entryPoints: ['tools/bots/main.ts'], outfile, bundle: true, platform: 'node', format: 'esm', target: 'node22', sourcemap: 'inline', logLevel: 'warning',
  });
  process.exitCode = spawnSync(process.execPath, ['--enable-source-maps', outfile, ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1;
} catch (e) {
  if (!e.errors) throw e;
  process.exitCode = 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
