/**
 * Runs the game's own TypeScript in Node, without browser and build:
 *
 *   const { createSim, products } = await importGame('src/sim/kernel.ts', 'src/data/index.ts');
 *   const sim = createSim({ seed: 1, bot: true });
 *
 * Works for everything that does not need the browser: src/shared, src/data, src/sim, src/test/presets.ts.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { cacheFolder, ROOT } from './paths.mjs';

const DAY = 24 * 60 * 60 * 1000;

/** The exports of all these files together. Files that share code share it as in the game. */
export async function importGame(...files) {
  process.setSourceMapsEnabled(true);
  return import(await bundleGame(...files));
}

/** The same as an address to import, for threads that load it themselves. */
export async function bundleGame(...files) {
  const { outputFiles } = await build({
    stdin: { contents: files.map((file) => `export * from './${file}';`).join('\n'), resolveDir: ROOT, sourcefile: 'entry.ts', loader: 'ts' },
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    sourcemap: 'inline',
    write: false,
    logLevel: 'error',
  });

  const code = outputFiles[0].contents;
  const folder = cacheFolder('node');
  const file = join(folder, `${createHash('sha256').update(code).digest('hex').slice(0, 16)}.mjs`);
  if (!existsSync(file)) {
    for (const old of readdirSync(folder)) {
      const path = join(folder, old);
      if (Date.now() - (statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? 0) > DAY) rmSync(path, { force: true });
    }
    // Written aside and renamed, so that a second tool never reads half a file.
    writeFileSync(`${file}.${process.pid}`, code);
    renameSync(`${file}.${process.pid}`, file);
  }
  return pathToFileURL(file).href;
}
