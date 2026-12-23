// Model sheets of everybody in the game: people from all sides and in all they do, animals frame by frame.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import * as esbuild from 'esbuild';
import { root, safeInline } from './build.mjs';
import { openPage } from './lib/browser.mjs';

const usage = `node tools/specimen-people.mjs out-folder [options]
  --only postie,game   only sheets whose name begins with one of these
Writes sheets as png, cost.txt, and index.html, where everybody moves.`;

/** The page with all its code in it, so that it runs from disk. */
export async function specimenPage(/** @type {string} */ out) {
  const bundle = await esbuild.build({
    absWorkingDir: root, entryPoints: ['tools/specimen-people.ts'], bundle: true, write: false, format: 'iife', target: 'es2022',
  });
  const html = await readFile(join(root, 'tools/specimen-people.html'), 'utf8');
  const file = join(out, 'index.html');
  await mkdir(out, { recursive: true });
  await writeFile(file, html.replace('<script src="specimen-people.ts"></script>', () => `<script>\n${safeInline(bundle.outputFiles[0].text)}\n</script>`));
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
  /** @type {string[]} */
  const notes = [];
  const say = (/** @type {string} */ line) => {
    notes.push(line);
    console.log(line);
  };
  const wanted = (/** @type {string} */ name) => !values.only || values.only.split(',').some((w) => name.startsWith(w));
  const ask = (/** @type {string} */ call, /** @type {unknown[]} */ ...args) => page.evaluate((/** @type {[string, unknown[]]} */ [c, a]) => /** @type {any} */ (window).specimen[c](...a), [call, args]);
  /** Has the page paint something, and saves it. */
  const sheet = async (/** @type {string} */ name, /** @type {string} */ call, /** @type {unknown[]} */ ...args) => {
    if (!wanted(name)) return;
    const told = await ask(call, ...args);
    await page.locator('canvas').screenshot({ path: join(out, `${name}.png`) });
    say(`${name}.png${told ? `  ${JSON.stringify(told)}` : ''}`);
  };
  try {
    await page.evaluate('specimen.stop()');
    if (wanted('cost')) {
      for (const [who, move, scale] of [['postie', 'walk', 170], ['postie', 'islet', 170], ['angler', 'fish', 170], ['hanne', 'walk', 170], ['postie', 'walk', 340]]) say(JSON.stringify(await ask('cost', who, move, scale, 200)));
      say(JSON.stringify(await ask('sheets', 170, 8)));
    }
    if (wanted('spill')) for (const line of [await ask('spill', await page.evaluate('specimen.animalNames'), 170)].flat()) say(line);
    const quarter = Math.PI / 4;
    await sheet('postie-eight', 'eight', ['postie'], 'stand', 280, 'meadow');
    await sheet('postie-large', 'eight', ['postie'], 'stand', 460, 'meadow');
    await sheet('postie-eight-walking', 'eight', ['postie'], 'walk', 280, 'paper');
    await sheet('postie-poses', 'poses', 'postie', 260, 'meadow', false);
    await sheet('postie-poses-black', 'poses', 'postie', 200, 'paper', true);
    for (const [name, moves] of /** @type {[string, string[]][]} */ ([
      ['going', ['walk', 'run', 'start', 'stop', 'ice']], ['being', ['stand', 'turn', 'shrug', 'lookUp', 'wave']], ['trouble', ['water', 'holdHat', 'lift', 'shiver']], ['glad', ['post', 'joy']],
    ])) await sheet(`postie-${name}`, 'strip', 'postie', moves, 220, name === 'going' ? 0.25 : quarter, 'meadow');
    await sheet('postie-story', 'story', 'postie', [[0.1, 'walk'], [0.9, 'water'], [3.4, 'joy']], 0, 4.4, 1 / 12, 170, 0.3, [1, 0.96], 11);
    await sheet('postie-stranded', 'strip', 'postie', ['islet', 'haystack'], 220, quarter, 'meadow', false, 10, {}, [0.84, 1.3]);
    await sheet('postie-carrying-lantern', 'strip', 'postie', ['stand', 'walk'], 220, 0.3, 'slate', false, 8, { carrying: 'lantern' });
    await sheet('postie-carrying-sign', 'strip', 'postie', ['stand', 'walk'], 220, 0.3, 'meadow', false, 8, { carrying: 'sign' }, [0.98, 1.16]);
    await sheet('angler-eight', 'eight', ['angler'], 'fish', 180, 'meadow');
    await sheet('angler-eight-waving', 'eight', ['angler'], 'wave', 180, 'meadow', false, 1);
    await sheet('postie-eight-joy', 'eight', ['postie'], 'joy', 220, 'meadow', false, 0.44);
    await sheet('postie-eight-waving', 'eight', ['postie'], 'wave', 220, 'meadow', false, 1);
    await sheet('angler-poses', 'poses', 'angler', 210, 'meadow', false);
    await sheet('angler-poses-black', 'poses', 'angler', 160, 'paper', true);
    await sheet('angler-fishing', 'strip', 'angler', ['catch', 'boot', 'dry'], 190, 0.6, 'meadow', false, 9, {}, [1.08, 1.3]);
    await sheet('angler-rest', 'strip', 'angler', ['tree', 'lifted', 'asleep', 'lookOver'], 190, 0.6, 'meadow', false, 9, {}, [1.08, 1.3]);
    await sheet('angler-rises', 'story', 'angler', [[0.2, 'rise'], [5.6, 'amble'], [9, 'stand'], [11, 'wave']], 0.2, 12.6, 0.4, 170, 0.35, [1.36, 1.42], 8);
    /** @type {string[]} */
    const looks = await page.evaluate('specimen.looks');
    await sheet('hanne-eight', 'eight', ['hanne'], 'stand', 280, 'meadow');
    await sheet('hanne-moves', 'strip', 'hanne', ['stand', 'walk', 'wave', 'lookUp'], 220, quarter, 'paper');
    await sheet('villagers-eight', 'eight', looks.slice(3), 'stand', 240, 'meadow');
    for (const move of ['walk', 'lookUp']) await sheet(`villagers-${move}`, 'eight', looks.slice(3), move, 170, 'meadow');
    if (wanted('ground')) for (const [who, move, heading] of [['postie', 'walk', 0], ['postie', 'walk', 1], ['postie', 'run', 0], ['postie', 'start', 0], ['postie', 'stop', 0], ['postie', 'ice', 0], ['angler', 'leave', 0], ['angler', 'amble', 0], ['angler', 'halt', 0], ['girl', 'walk', 0]]) await sheet(`ground-${who}-${move}-${heading}`, 'ground', who, move, 170, heading);
    for (const where of ['meadow', 'snow', 'water', 'night']) {
      await sheet(`game-${where}`, 'scene', where, 170);
      await sheet(`game-small-${where}`, 'scene', where, 113);
    }
    /** @type {string[]} */
    const names = await page.evaluate('specimen.animalNames');
    for (const name of names) await sheet(`animals-${name}`, 'strips', [name], ['bull'].includes(name) ? 230 : ['songbird', 'swallow', 'frog', 'fish', 'butterfly', 'snail'].includes(name) ? 400 : 280, 'meadow');
    await sheet('animals-all-black', 'strips', names, 170, 'paper', { kinds: [0], black: true });
  } finally {
    await close();
  }
  if (errors.length) throw new Error(errors.join('\n'));
  if (!values.only) await writeFile(join(out, 'cost.txt'), `${notes.join('\n')}\n`);
  console.log(`${out} in ${((performance.now() - started) / 1000).toFixed(0)} s`);
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) await main();
