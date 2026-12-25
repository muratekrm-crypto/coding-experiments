/**
 * Everything one can have on the screen, in windows from a postcard to the largest screen: one sheet of pictures for each
 * size, and a list of what is cut off, lies on something else, is too small to read or cannot be clicked.
 *
 *   node tools/windows.mjs                                     all of it, to .shots/windows
 *   node tools/windows.mjs --only title,menu --size 420x720    some of it
 *   node tools/windows.mjs --text 1.5                          with large type
 *   node tools/windows.mjs --blind                             the interface without the shop behind it: no render slot
 *
 * One page is pulled from size to size, as somebody pulls at a window. Ends with 1 if there is a fault.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { sitDown } from '../tests/game/driver.mjs';
import { ROOT } from './lib/paths.mjs';
import { joinPictures } from './lib/sheet.mjs';
import { AFTER, faultsOf, follows, isPostcard, pull, reset, SCENES, WINDOWS } from './lib/windows.mjs';

const { values } = parseArgs({
  options: { only: { type: 'string' }, size: { type: 'string' }, text: { type: 'string', default: '1' }, out: { type: 'string', default: '.shots/windows' }, blind: { type: 'boolean', default: false } },
});
const sizes = values.size ? values.size.split(',').map((size) => size.split('x').map(Number)) : WINDOWS;
const wanted = values.only?.split(',') ?? Object.keys(SCENES);
for (const name of wanted) if (!SCENES[name]) throw new Error(`There is no ${name}, only ${Object.keys(SCENES).join(', ')}`);
// What follows from the one before has to be played, even if nobody wants a picture of it.
const needed = new Set(['title', 'morning', ...wanted.flatMap((one) => (AFTER[one] ?? []))]);
const folder = resolve(ROOT, values.out);
mkdirSync(folder, { recursive: true });
const begin = performance.now();
const name = ([width, height]) => `${width}x${height}${values.text === '1' ? '' : `@${values.text}`}`;

const hand = await sitDown({ title: true, blind: values.blind, width: 1280, height: 720, click: false });
const { page } = hand;
const sheets = new Map(sizes.map((size) => [name(size), []]));
let count = 0;
try {
  await page.evaluate((size) => __sc.setting('textSize', size), Number(values.text));
  for (const [scene, goThere] of Object.entries(SCENES)) {
    if (!wanted.includes(scene) && !needed.has(scene)) continue;
    if (!follows(scene)) await reset(hand);
    await goThere({ page, hand });
    if (!wanted.includes(scene)) continue;
    for (const size of sizes) {
      await pull({ page, hand }, size);
      const faults = await faultsOf(page);
      if (!isPostcard(size) || scene === 'title') count += faults.length;
      for (const fault of faults) console.log(`${name(size)} ${scene}: ${fault}`);
      const image = await hand.shot(join(folder, `${name(size)}-${scene}.png`));
      sheets.get(name(size)).push({ image, label: scene });
    }
    await hand.resize(1280, 720);
  }
  for (const size of sizes) writeFileSync(join(folder, `sheet-${name(size)}.png`), await joinPictures(page.context(), sheets.get(name(size)), { width: size[0], height: size[1] }));
  for (const problem of new Set([...hand.problems, ...(await hand.errors())])) {
    count++;
    console.log(problem);
  }
} finally {
  await hand.close();
}
console.log(`${relative(process.cwd(), folder)}: ${wanted.length} × ${sizes.length} pictures, ${count} faults (${((performance.now() - begin) / 1000).toFixed(0)} s)`);
if (count > 0) process.exitCode = 1;
