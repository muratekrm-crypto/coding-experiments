// Draws everything the pen can draw, on every ground and at every size the game uses, to judge it by eye.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import * as esbuild from 'esbuild';
import { root, safeInline } from './build.mjs';
import { openPage } from './lib/browser.mjs';

const usage = `node tools/specimen-ink.mjs out-folder [options]
  --only trees,boil   only sheets whose name begins with one of these
  --names oak,willow  one sheet of just these pictures instead, with
  --scale 340         pixels to a map cell
  --seeds 1,2,3       variants of each
  --ground paper      paper, meadow, frost, or any other pigment
Writes sheets as png, cost.txt, and index.html, where the lines move.`;

/** The page with all its code in it, so that it runs from disk. */
export async function specimenPage(/** @type {string} */ out) {
  const bundle = await esbuild.build({
    absWorkingDir: root, entryPoints: ['tools/specimen-ink.ts'], bundle: true, write: false, format: 'iife', target: 'es2022',
  });
  const html = await readFile(join(root, 'tools/specimen-ink.html'), 'utf8');
  const file = join(out, 'index.html');
  await mkdir(out, { recursive: true });
  await writeFile(file, html.replace('<script src="specimen-ink.ts"></script>', () => `<script>\n${safeInline(bundle.outputFiles[0].text)}\n</script>`));
  return file;
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      only: { type: 'string' }, names: { type: 'string' }, scale: { type: 'string', default: '340' },
      seeds: { type: 'string', default: '1,2,3' }, ground: { type: 'string', default: 'paper' },
    },
  });
  if (positionals.length !== 1) {
    console.error(usage);
    process.exit(2);
  }
  const started = performance.now();
  const out = resolve(positionals[0]);
  const { page, close, errors } = await openPage({ file: await specimenPage(out), width: 1920, height: 1080 });
  /** @type {string[]} */
  const cost = [];
  const say = (/** @type {string} */ line) => {
    cost.push(line);
    console.log(line);
  };
  /** Has the page paint something, and saves it. */
  const sheet = async (/** @type {string} */ name, /** @type {string} */ call, /** @type {unknown[]} */ ...args) => {
    if (values.only && !values.only.split(',').some((w) => name.startsWith(w))) return;
    const told = await page.evaluate((/** @type {[string, unknown[]]} */ [c, a]) => /** @type {any} */ (window).specimen[c](...a), [call, args]);
    if (told === false) return;
    await page.locator('canvas').screenshot({ path: join(out, `${name}.png`) });
    say(`${name}.png${told?.ms ? `  ${told.ms} ms, ${told.strokes} strokes` : ''}`);
  };
  try {
    await page.evaluate('specimen.stop()');
    if (values.names) {
      await sheet('names', 'show', values.names.split(','), +values.scale, values.seeds.split(',').map(Number), values.ground, 1900);
      return;
    }
    if (!values.only) {
      // Measured first, while the page is nearly as cold as the game is when it starts
      for (const [scale, budget, how] of /** @type {[number, number, string][]} */ ([
        [170, 1e9, 'first time, in one go'], [170, 1e9, 'second time'], [170, 8, 'in slices of 8 ms'], [340, 1e9, 'at double size'],
      ])) {
        const c = await page.evaluate((/** @type {number[]} */ [s, b]) => /** @type {any} */ (window).specimen.paint(s, b), [scale, budget]);
        say(`${c.pictures} pictures x 3 at ${scale} px to a cell, ${how}: ${c.painting} ms painting in ${c.slices} slices, longest ${c.longest} ms; ${c.sheets.join(', ')}; ${c.megabytes} MB`);
        if (how === 'second time') for (let i = 0; i < 4; i++) await sheet(`sheet-${i}`, 'painted', i, 'meadow');
      }
    }
    await sheet('hand', 'hand', 1.6);
    /** @type {Record<string, string[]>} */
    const groups = await page.evaluate('Object.fromEntries(Object.entries(specimen.groups).map(([k, v]) => [k, Object.keys(v)]))');
    const land = ['trees', 'winter', 'meadow', 'built', 'works', 'post'];
    const all = land.flatMap((g) => groups[g]);
    const grounds = [['paper', 'paper'], ['meadow', 'meadow'], ['snow', 'frost']];
    for (const [word, pigment] of grounds) await sheet(`land-170-${word}`, 'show', all, 170, [1], pigment, 1900);
    for (const [word, pigment] of grounds) await sheet(`small-40-${word}`, 'show', all, 40, [1], pigment, 960);
    for (const g of land) for (const [word, pigment] of grounds.slice(0, 2)) await sheet(`${g}-340-${word}`, 'show', groups[g], 340, [1], pigment, 1900);
    for (const g of ['desk', 'far', 'marks']) for (const scale of [170, 340]) await sheet(`${g}-${scale}`, 'show', groups[g], scale, [1], 'paper', 1900);
    await sheet('kinds', 'show', [...groups.trees, 'treeBare', 'treeSnow', 'bush', 'stones'], 170, [1, 2, 3, 4, 5], 'meadow', 1900);
    await sheet('boil', 'show', ['oak', 'willow', 'cottageThatch', 'letterboxUp', 'spruce', 'spring'], 340, [1], 'paper', 1600, 3);
    await sheet('boil-strip', 'boil', ['oak', 'cottageThatch', 'letterboxUp', 'help'], 340, 3);
  } finally {
    await close();
  }
  if (errors.length) throw new Error(errors.join('\n'));
  if (!values.only) await writeFile(join(out, 'cost.txt'), `${cost.join('\n')}\n`);
  console.log(`${out} in ${((performance.now() - started) / 1000).toFixed(0)} s`);
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) await main();
