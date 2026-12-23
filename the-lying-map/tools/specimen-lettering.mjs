// Sets everything that is written in the game, in every hand and at every size it is used, to judge it by eye.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import * as esbuild from 'esbuild';
import { root, safeInline } from './build.mjs';
import { openPage } from './lib/browser.mjs';

const usage = `node tools/specimen-lettering.mjs out-folder [--only title,names]
Writes sheets as png (only those whose names begin with one of these words), cost.txt, and index.html, where the title
writes itself and any text can be tried in any hand.`;

/** The page with all its code in it, so that it runs from disk. */
export async function specimenPage(/** @type {string} */ out) {
  const bundle = await esbuild.build({
    absWorkingDir: root, entryPoints: ['tools/specimen-lettering.ts'], bundle: true, write: false, format: 'iife', target: 'es2022',
  });
  const html = await readFile(join(root, 'tools/specimen-lettering.html'), 'utf8');
  const file = join(out, 'index.html');
  await mkdir(out, { recursive: true });
  await writeFile(file, html.replace('<script src="specimen-lettering.ts"></script>', () => `<script>\n${safeInline(bundle.outputFiles[0].text)}\n</script>`));
  return file;
}

async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { only: { type: 'string' } } });
  if (positionals.length !== 1) {
    console.error(usage);
    process.exit(2);
  }
  const started = performance.now();
  const out = resolve(positionals[0]);
  const { page, close, errors } = await openPage({ file: await specimenPage(out), width: 1920, height: 1080 });
  const sheet = async (/** @type {string} */ name, /** @type {string} */ call, /** @type {unknown[]} */ ...args) => {
    if (values.only && !values.only.split(',').some((w) => name.startsWith(w))) return;
    await page.evaluate((/** @type {[string, unknown[]]} */ [c, a]) => /** @type {any} */ (window).specimen[c](...a), [call, args]);
    await page.locator('canvas').screenshot({ path: join(out, `${name}.png`) });
    console.log(`${name}.png`);
  };
  try {
    await page.evaluate('specimen.stop()');
    if (!values.only) {
      const cost = /** @type {string[]} */ (await page.evaluate('specimen.cost()'));
      console.log(cost.join('\n'));
      await writeFile(join(out, 'cost.txt'), `${cost.join('\n')}\n`);
    }
    await sheet('title-lying', 'page', 120, 0, 'wide');
    await sheet('title-living', 'page', 120, 1, 'wide');
    await sheet('title-tall', 'page', 120, 0, 'tall');
    await sheet('title-line', 'page', 90, 0, 'line');
    await sheet('title-states', 'states', 80);
    for (const size of [20, 28, 40, 90]) {
      await sheet(`names-${size}-paper`, 'names', size);
      await sheet(`names-${size}-blue`, 'names', size, 'water');
      await sheet(`names-${size}-green`, 'names', size, 'meadow');
    }
    await sheet('notes-22', 'notes', 22);
    await sheet('notes-30', 'notes', 30);
    await sheet('envelopes', 'envelopes', 34);
    await sheet('buttons', 'buttons');
    await sheet('strip', 'strip', 32);
    await sheet('rivers', 'rivers');
    for (const style of /** @type {string[]} */ (await page.evaluate('specimen.STYLES'))) await sheet(`style-${style}`, 'alphabet', style, 58);
  } finally {
    await close();
  }
  if (errors.length) throw new Error(errors.join('\n'));
  console.log(`${out} in ${((performance.now() - started) / 1000).toFixed(0)} s`);
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) await main();
