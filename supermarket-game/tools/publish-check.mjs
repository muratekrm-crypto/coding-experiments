/**
 * Builds the game and says whether the result can be published, and how:
 *
 *   node tools/publish-check.mjs                    npm run build, then every rule of docs/architecture.md 8
 *   node tools/publish-check.mjs --folder dist      a folder that is there already
 *   node tools/publish-check.mjs --json groups.json the groups as [[{ as, path }]], ready for the publishing calls
 *   node tools/publish-check.mjs --list             the names of all files
 *
 * Reads every file: types that are served, sizes, relative addresses, other hosts, things the viewer blocks, the head
 * of index.html. Then opens the page once, without 3D, and listens what it asks for. Every fault comes with file and
 * line, and with the place in src if the same words stand there. It publishes nothing. What it cannot see: files that
 * are only asked for later in the game, if their names are put together from parts.
 */
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { openGame } from './lib/browser.mjs';
import { ROOT } from './lib/paths.mjs';
import { checkFolder, groupsOf, nameFrom } from './lib/publish.mjs';

const { values } = parseArgs({ options: { folder: { type: 'string' }, json: { type: 'string' }, list: { type: 'boolean', default: false }, 'no-page': { type: 'boolean', default: false } } });

if (!values.folder) {
  const { status, stdout, stderr } = spawnSync('npm', ['run', 'build'], { cwd: ROOT, encoding: 'utf8' });
  if (status !== 0) {
    console.error(`npm run build failed:\n${stdout}${stderr}`);
    process.exit(1);
  }
}
const folder = resolve(values.folder ?? join(ROOT, 'dist'));
const { files, whole, problems } = checkFolder(folder);
if (!values['no-page'] && files.some(({ path }) => path === 'index.html')) problems.push(...(await open()));

/** What the page asks for when it starts. */
async function open() {
  const outside = new Set();
  let game;
  try {
    game = await openGame({
      built: folder, query: { test: 1, blind: 1 },
      prepare: (page) => void page.on('request', (request) => {
        const { protocol, hostname, href } = new URL(request.url());
        if (/^(http|ws)/.test(protocol) && hostname !== '127.0.0.1') outside.add(`the page asks ${href}`);
      }),
    });
    await game.page.evaluate(() => window.__sc.advance(1, { fps: 10 }));
    return [...outside, ...new Set([...game.problems, ...(await game.page.evaluate(() => window.__sc.errors()))])];
  } catch (error) {
    return [...outside, `the page does not start: ${error.message}`];
  } finally {
    await game?.close();
  }
}

const groups = groupsOf(files);
if (values.json) writeFileSync(values.json, JSON.stringify(groups.map(({ list }) => list.map(({ path }) => ({ as: path, path: join(folder, path) }))), null, 1));
console.log(`${nameFrom(folder)}: ${files.length} files, ${(whole / 1e6).toFixed(1)} MB, in ${groups.length} group${groups.length > 1 ? 's' : ''}`);
for (const [i, { list, bytes }] of groups.entries()) {
  if (groups.length > 1) console.log(`  group ${i + 1}: ${list.length} files, ${(bytes / (1 << 20)).toFixed(1)} MiB${i === 0 ? ', with index.html: first when the page is new, last when it is there already' : ''}`);
  if (values.list) for (const file of list) console.log(`    ${file.path}  ${(file.bytes / 1000).toFixed(0)} kB`);
}
if (problems.length === 0) console.log('Can be published.');
else {
  console.log(`\n${problems.length} reason${problems.length > 1 ? 's' : ''} not to publish:\n${problems.slice(0, 30).map((line) => `- ${line}`).join('\n')}`);
  process.exitCode = 1;
}
