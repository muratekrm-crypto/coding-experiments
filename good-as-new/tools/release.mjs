/** Makes a build that can go to the link, and says what changes there. `node tools/release.mjs --help` */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readArgs, UsageError } from './lib/args.mjs';
import { changes, filesOf, refused, sizeOf } from './lib/live.mjs';
import { main } from './lib/page.mjs';

const USAGE = `node tools/release.mjs <folder> [options]

  Builds the game into <folder>, takes out what no page of it asks for, and compares it with
  what is at the link now (docs/live.json). <folder>.json then holds the names to send and to remove.

  --built               <folder> has been built already, only compare
  --live <version>      it has gone out: writes docs/live.json. Commit that file`;

const root = fileURLToPath(new URL('..', import.meta.url));
const LIVE = join(root, 'docs/live.json');

/** Only the first build with its one bolt asks for these, and it isn't at the link any more. They go from here when it goes. */
const NOT_ASKED = [
  /^assets\/packs\/(corner_room|e1_parts|hand_things|keklik_first|keklik_wedding|sabri_sits|zeyno_first)\.wasm$/,
  /^assets\/light\/corner/,
  /^js\/one-?bolt/,
];

const mb = (bytes) => `${(bytes / 1e6).toFixed(1)} MB`;

await main(USAGE, async () => {
  const { values, positionals: [folder, ...more] } = readArgs({ built: { type: 'boolean' }, live: { type: 'string' } });
  if (folder === undefined || more.length > 0) throw new UsageError('One folder to build into');
  const out = resolve(folder);
  if (values.built || values.live !== undefined) {
    if (!existsSync(join(out, 'index.html'))) throw new UsageError(`There is no build in ${out}`);
  } else {
    execFileSync('npx', ['vite', 'build', '--outDir', out, '--emptyOutDir'], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] });
    for (const [name, { path }] of Object.entries(filesOf(out))) if (NOT_ASKED.some((one) => one.test(name))) rmSync(path);
  }

  const files = filesOf(out);
  const commit = execFileSync('git', ['rev-parse', '--short=8', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
  if (values.live !== undefined) {
    const sums = Object.fromEntries(Object.keys(files).sort().map((name) => [name, files[name].sum]));
    writeFileSync(LIVE, `${JSON.stringify({ version: values.live, commit, files: sums }, null, 1)}\n`);
    console.log(`docs/live.json: ${Object.keys(sums).length} files of ${commit}, version ${values.live}`);
    return;
  }

  const live = existsSync(LIVE) ? JSON.parse(readFileSync(LIVE, 'utf8')) : { version: 'nothing', commit: '', files: {} };
  const { send, remove } = changes(files, live.files);
  writeFileSync(`${out}.json`, `${JSON.stringify({ base_version: live.version, files: send.map((as) => ({ as, path: files[as].path })), remove }, null, 1)}\n`);
  console.log(`${Object.keys(files).length} files, ${mb(sizeOf(files))}, of ${commit}. At the link: ${live.version} ${live.commit}`);
  console.log(`${send.length} files to send, ${mb(send.reduce((sum, name) => sum + files[name].size, 0))}; ${remove.length} to remove. ${out}.json`);
  const page = readFileSync(files['index.html'].path, 'utf8');
  for (const what of [/<title>[^<]*<\/title>/, /<meta name="claude:search"[^>]*>/]) console.log(what.exec(page)?.[0] ?? `NOT IN index.html: ${what}`);
  const no = refused(files);
  for (const why of no) console.log(`REFUSED: ${why}`);
  if (no.length > 0) process.exitCode = 1;
});
