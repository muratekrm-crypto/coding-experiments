// Packages the artifact build for publishing as a claude.ai Artifact.
//
//   npm run build:artifact && node tools/artifact.mjs <outDir>
//
// The artifact host wraps the page in its own <!doctype><head><body> skeleton, so the page file may
// only contain <title>, <style>/<link> and body content. It only serves standard web types, so every
// data/*.bin ships as *.bin.b64.txt (src/core/data.js decodes it when built with VITE_ARTIFACT=1).
// Prints the `files` map (published path -> source path) for the publish call.
import { readFileSync, writeFileSync, mkdirSync, cpSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const out = process.argv[2];
const dist = process.argv[3] || 'dist-artifact';
if (!out) {
  console.error('usage: node tools/artifact.mjs <outDir> [distDir]');
  process.exit(1);
}
const SERVED = new Set(['.html', '.css', '.js', '.mjs', '.wasm', '.json', '.txt', '.png', '.jpg', '.jpeg', '.webp', '.avif', '.svg', '.gif', '.ico', '.woff', '.woff2', '.mp3', '.ogg', '.wav', '.mp4', '.webm']);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const html = readFileSync(join(dist, 'index.html'), 'utf8');
const head = /<head>([\s\S]*?)<\/head>/i.exec(html)[1];
const body = /<body>([\s\S]*?)<\/body>/i.exec(html)[1];
const keep = [
  /<title>[\s\S]*?<\/title>/i.exec(head)[0],
  ...(head.match(/<link rel="icon"[^>]*>/gi) || []),
  ...(head.match(/<link rel="modulepreload"[^>]*>/gi) || []),
  ...(head.match(/<style>[\s\S]*?<\/style>/gi) || []),
];
const scripts = [...(head.match(/<script[\s\S]*?<\/script>/gi) || []), ...(body.match(/<script[\s\S]*?<\/script>/gi) || [])];
const bodyNoScripts = body.replace(/<script[\s\S]*?<\/script>/gi, '').trim();
writeFileSync(join(out, 'index.html'), `${keep.join('\n')}\n${bodyNoScripts}\n${[...new Set(scripts)].join('\n')}\n`);

cpSync(join(dist, 'assets'), join(out, 'assets'), { recursive: true });
cpSync(join(dist, 'data'), join(out, 'data'), { recursive: true });
const walk = (dir) => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]));
for (const p of walk(join(out, 'data'))) {
  if (!p.endsWith('.bin')) continue;
  writeFileSync(`${p}.b64.txt`, readFileSync(p).toString('base64'));
  rmSync(p);
}
const files = {};
let total = 0;
for (const p of [...walk(join(out, 'assets')), ...walk(join(out, 'data'))]) {
  const rel = p.slice(out.length + 1);
  const size = statSync(p).size;
  total += size;
  if (!SERVED.has(extname(p).toLowerCase())) console.error(`WARNING: ${rel} is not a served type`);
  if (size > 16e6) console.error(`WARNING: ${rel} is ${(size / 1e6).toFixed(1)} MB (> 16 MB limit)`);
  files[rel] = rel;
}
console.error(`${Object.keys(files).length} files, ${(total / 1e6).toFixed(1)} MB`);
console.log(JSON.stringify(files));
