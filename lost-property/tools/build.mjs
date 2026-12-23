#!/usr/bin/env node
/**
 * Builds the game into dist/: one folder with relative addresses that can be opened from any path of any file server.
 *   node tools/build.mjs                 small, for players
 *   node tools/build.mjs --dev           with source maps and test hooks
 *   node tools/build.mjs --fixture       the stand-in from tests/play/fixture instead of the game
 *   node tools/build.mjs --out folder    somewhere else
 *   node tools/build.mjs --limit 20      fails above so many MB (default 25)
 */
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { bytes, rel, root, walk } from './lib/files.mjs';
import { Problem, command, parse, started } from './lib/args.mjs';

const LIMIT = 25; // MB
const fixture = path.join(root, 'tests/play/fixture');
const SKIP = /(^|\/)(\.[^/]*|README[^/]*|.*\.(md|map|zip|flac|aiff?|psd|xcf))$/i;

/** What is built: the game, or the stand-in as long as there is no game. */
export function entries(useFixture = false) {
  const game = path.join(root, 'src/main.ts'), standIn = useFixture || !fs.existsSync(game), points = { main: standIn ? path.join(fixture, 'main.ts') : game };
  const worker = standIn ? path.join(fixture, 'worker.ts') : path.join(root, 'src/render/worker.ts');
  if (fs.existsSync(worker)) points.worker = worker;
  return { standIn, points };
}
/** main.js is a module. worker.js is a plain script: that is the only kind that also starts from a blob: address inside a sandboxed frame. */
export async function bundle({ main, worker }, outdir, { dev = false, sourcemap = dev ? 'linked' : false } = {}) {
  const shared = { bundle: true, target: 'es2022', minify: !dev, sourcemap, legalComments: 'none', charset: 'utf8', loader: { '.json': 'json', '.glsl': 'text' }, define: { DEV: String(!!dev) }, logLevel: 'silent', outdir };
  await Promise.all([build({ ...shared, entryPoints: { main }, format: 'esm' }), worker && build({ ...shared, entryPoints: { worker }, format: 'iife' })]);
}

/** All string files of a language as one list of trees, ready for makeStrings(...list) in src/core/strings.ts. */
export function joinStrings(language) {
  return JSON.stringify(walk(path.join(root, 'strings', language), f => f.endsWith('.json')).map(f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Problem(`${rel(f)} is not valid JSON: ${e.message}`); } }));
}
export const languages = () => fs.existsSync(path.join(root, 'strings')) ? fs.readdirSync(path.join(root, 'strings'), { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name) : [];

/** index.html, assets/ as it is, and strings/<language>.json. */
export function copyStatic(out) {
  fs.mkdirSync(path.join(out, 'strings'), { recursive: true });
  fs.copyFileSync(path.join(root, 'index.html'), path.join(out, 'index.html'));
  for (const f of walk(path.join(root, 'assets'), f => !SKIP.test(rel(f)))) { const to = path.join(out, rel(f)); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(f, to); }
  for (const l of languages()) fs.writeFileSync(path.join(out, 'strings', `${l}.json`), joinStrings(l));
}

/** Builds next to the target and then swaps, so that nobody ever sees half a build. */
export async function buildGame({ out = path.join(root, 'dist'), dev = false, fixture: useFixture = false } = {}) {
  const { standIn, points } = entries(useFixture), tmp = `${out}.new-${process.pid}`;
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
  try {
    await bundle(points, tmp, { dev }).catch(e => { throw new Problem('The code does not build:\n' + explain(e)); });
    copyStatic(tmp);
    const files = walk(tmp).map(f => ({ name: rel(f, tmp), size: fs.statSync(f).size })), total = files.reduce((s, f) => s + f.size, 0);
    fs.rmSync(out, { recursive: true, force: true }); fs.renameSync(tmp, out);
    return { out, standIn, files, total };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
export const explain = e => (e.errors ?? []).map(x => `  ${x.location ? `${x.location.file}:${x.location.line}:${x.location.column + 1}  ` : ''}${x.text}`).join('\n') || String(e.message ?? e);

if (started(import.meta)) await command(async () => {
  const { opt } = parse(process.argv.slice(2), { dev: 0, fixture: 0, out: 1, limit: 1 }), limit = Number(opt.limit ?? LIMIT) * 1024 * 1024, t = performance.now();
  const r = await buildGame({ dev: opt.dev, fixture: opt.fixture, ...(opt.out && { out: path.resolve(opt.out) }) });
  if (r.standIn) console.log(opt.fixture ? 'This is the stand-in, not the game.' : 'src/main.ts does not exist yet: this is the stand-in from tests/play/fixture, not the game.');
  for (const f of [...r.files].sort((a, b) => b.size - a.size)) console.log(`${bytes(f.size).padStart(10)}  ${f.name}`);
  console.log(`${bytes(r.total).padStart(10)}  in ${r.files.length} files, ${rel(r.out) || r.out}, ${Math.round(performance.now() - t)} ms`);
  if (!(r.total <= limit)) { console.error(`Too big: the limit is ${bytes(limit)}.`); return 1; }
});
