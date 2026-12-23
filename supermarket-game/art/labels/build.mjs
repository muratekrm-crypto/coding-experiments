/**
 * Prints all labels and cartons: `node art/labels/build.mjs` writes public/labels. The drawings are src/label; this only
 * opens a page that has them. Stops without writing when a label breaks a rule of src/label/inspect.ts.
 * `--check` writes nothing and fails if public/labels is not what would be written.
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openGame } from '../../tools/lib/browser.mjs';
import { ROOT } from '../../tools/lib/paths.mjs';
import { stampOf } from './stamp.mjs';

const FOLDER = join(ROOT, 'public/labels');
const isCheck = process.argv.includes('--check');

const game = await openGame({ query: { test: 1, stage: 'labels' }, width: 64, height: 64 });
let made;
try {
  const complaints = await game.page.evaluate(() => window.__sc.labels.problems());
  if (complaints.length > 0) throw new Error(`These labels are not finished:\n${complaints.join('\n')}`);
  made = await game.page.evaluate(() => window.__sc.labels.sheets());
  if (game.problems.length > 0) throw new Error(game.problems.join('\n'));
} finally {
  await game.close();
}

const files = new Map(Object.entries(made.files).map(([name, data]) => [name, Buffer.from(data, 'base64')]));
// One product to a line.
const stamp = await stampOf(Object.keys(made.index.labels.places));
const index = JSON.stringify({ stamp, ...made.index }, null, 2).replace(/\[\s*(\d+),\s*(\d+)\s*\]/g, '[$1, $2]');
files.set('index.json', Buffer.from(`${index}\n`));

mkdirSync(FOLDER, { recursive: true });
const known = readdirSync(FOLDER);
const isSame = (name) => known.includes(name) && readFileSync(join(FOLDER, name)).equals(files.get(name));
const changed = [...files.keys()].filter((name) => !isSame(name));
const old = known.filter((name) => !files.has(name));

if (isCheck && changed.length + old.length > 0) throw new Error(`public/labels is out of date: ${[...changed, ...old].join(', ')}`);
for (const name of changed) writeFileSync(join(FOLDER, name), files.get(name));
for (const name of old) rmSync(join(FOLDER, name));

const sizes = [...files].map(([name, { length }]) => `${name} ${Math.ceil(length / 1000)} kB`);
process.stdout.write(`${Object.keys(made.index.labels.places).length} products, ${changed.length} files changed: ${sizes.join(', ')}\n`);
