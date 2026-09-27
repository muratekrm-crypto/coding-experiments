// Packages the production build (dist/) for publishing as a claude.ai Artifact.
//
//   npm run build:artifact && node tools/artifact.mjs <outDir> [distDir=dist-artifact]
//
// The artifact host only serves standard web types, so .bin data files are shipped as base64
// text (x.bin -> x.bin.b64.txt); builds made with VITE_BIN_AS_B64=1 decode them transparently
// (src/core/bin-fetch.js).
//
// The Artifact host wraps the page in its own <!doctype html><head><body> skeleton, so the page
// file must contain only <title>, <style> and body content. Assets and data are published
// alongside it under the same relative paths. Prints the `files` map for the publish call.
import { readFileSync, writeFileSync, mkdirSync, cpSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2];
const dist = process.argv[3] || 'dist-artifact';
if (!out) {
  console.error('usage: node tools/artifact.mjs <outDir>');
  process.exit(1);
}
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

let html = readFileSync(join(dist, 'index.html'), 'utf8');
const head = /<head>([\s\S]*?)<\/head>/i.exec(html)[1];
const body = /<body>([\s\S]*?)<\/body>/i.exec(html)[1];
const title = /<title>[\s\S]*?<\/title>/i.exec(head)[0];
const styles = head.match(/<style>[\s\S]*?<\/style>/gi).join('\n');
const links = (head.match(/<link rel="icon"[^>]*>/gi) || []).join('\n');
const scripts = (head.match(/<script[\s\S]*?<\/script>/gi) || []).join('\n');
const page = `${title}\n${links}\n${styles}\n${body.trim()}\n${scripts}\n`;
writeFileSync(join(out, 'index.html'), page);

cpSync(join(dist, 'assets'), join(out, 'assets'), { recursive: true });
cpSync(join(dist, 'data'), join(out, 'data'), { recursive: true });
for (const f of readdirSync(join(out, 'data'))) {
  if (!f.endsWith('.bin')) continue;
  const p = join(out, 'data', f);
  writeFileSync(`${p}.b64.txt`, readFileSync(p).toString('base64'));
  rmSync(p);
}

const files = {};
for (const dir of ['assets', 'data']) {
  for (const f of readdirSync(join(out, dir))) {
    const p = `${dir}/${f}`;
    files[p] = p;
  }
}
console.log(JSON.stringify(files, null, 2));
