// Packages the production build (dist/) for publishing as a claude.ai Artifact.
//
//   npm run build && node tools/artifact.mjs <outDir>
//
// The Artifact host wraps the page in its own <!doctype html><head><body> skeleton, so the page
// file must contain only <title>, <style> and body content. Assets and data are published
// alongside it under the same relative paths. Prints the `files` map for the publish call.
import { readFileSync, writeFileSync, mkdirSync, cpSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2];
if (!out) {
  console.error('usage: node tools/artifact.mjs <outDir>');
  process.exit(1);
}
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

let html = readFileSync('dist/index.html', 'utf8');
const head = /<head>([\s\S]*?)<\/head>/i.exec(html)[1];
const body = /<body>([\s\S]*?)<\/body>/i.exec(html)[1];
const title = /<title>[\s\S]*?<\/title>/i.exec(head)[0];
const styles = head.match(/<style>[\s\S]*?<\/style>/gi).join('\n');
const links = (head.match(/<link rel="icon"[^>]*>/gi) || []).join('\n');
const scripts = (head.match(/<script[\s\S]*?<\/script>/gi) || []).join('\n');
const page = `${title}\n${links}\n${styles}\n${body.trim()}\n${scripts}\n`;
writeFileSync(join(out, 'index.html'), page);

cpSync('dist/assets', join(out, 'assets'), { recursive: true });
cpSync('dist/data', join(out, 'data'), { recursive: true });

const files = {};
for (const dir of ['assets', 'data']) {
  for (const f of readdirSync(join(out, dir))) {
    const p = `${dir}/${f}`;
    files[p] = f.endsWith('.bin') ? { from: p, contentType: 'application/octet-stream' } : p;
  }
}
console.log(JSON.stringify(files, null, 2));
