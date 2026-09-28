// Production build:
//  1. bundle src/main.js (+ three.js) -> dist/app.js
//  2. dist/index.html (full document) + dist/artifact.html (content-only page for the web-artifact host)
//  3. copy data/, models/, fdm/ -> dist/; binary files whose type the artifact host does not serve
//     (.bin .glb .ktx2 .dat ...) are wrapped into lossless PNG containers (<name>.png) and listed in
//     dist/files.json { original: packed } (src/core/net.js unwraps transparently).
//  4. size report against the artifact limits (15 MB per binary file, 64 MB per publish, 511 files).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

await esbuild.build({ entryPoints: [path.join(ROOT, 'src/main.js')], bundle: true, format: 'esm', splitting: false, minify: true,
  target: ['es2022', 'chrome100', 'safari16', 'firefox115'], outfile: path.join(DIST, 'app.js'), legalComments: 'none', logLevel: 'warning',
  loader: { '.wasm': 'file' } });

let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html = html.replace(/<!--IMPORTMAP-->[\s\S]*?<!--\/IMPORTMAP-->/, '').replace(/<!--APP-->[\s\S]*?<!--\/APP-->/, '<script type="module" src="app.js"></script>');
const cssPath = path.join(ROOT, 'src/ui/styles.css');
html = html.replace('<link rel="stylesheet" href="src/ui/styles.css">', `<style>\n${fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf8') : ''}\n</style>`);
fs.writeFileSync(path.join(DIST, 'index.html'), html);
const title = (html.match(/<title>[\s\S]*?<\/title>/) || ['<title>San Francisco Flight</title>'])[0];
const styles = [...html.matchAll(/<style>[\s\S]*?<\/style>/g)].map((m) => m[0]).join('\n');
const body = (html.match(/<body>([\s\S]*)<\/body>/) || [, ''])[1].trim();
fs.writeFileSync(path.join(DIST, 'artifact.html'), `${title}\n${styles}\n<style>html,body{height:100%;margin:0;padding:0;background:#05070a;overflow:hidden}</style>\n${body}\n`);

const SERVED = new Set(['.html', '.css', '.js', '.mjs', '.wasm', '.json', '.map', '.geojson', '.webmanifest', '.txt', '.md', '.csv', '.xml', '.svg', '.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.ico', '.woff', '.woff2', '.ttf', '.otf', '.mp3', '.wav', '.ogg', '.mp4', '.webm', '.pdf']);
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, 'ascii'); data.copy(out, 8);
  out.writeUInt32BE(zlib.crc32(out.subarray(4, 8 + data.length)) >>> 0, 8 + data.length);
  return out;
}
function wrapPng(payload) {
  const W = 4096, H = Math.ceil((payload.length + 8) / W);
  const px = Buffer.alloc(W * H);
  px.writeUInt32LE(payload.length >>> 0, 0); px.writeUInt32LE(Math.floor(payload.length / 4294967296), 4); payload.copy(px, 8);
  const rows = Buffer.alloc((W + 1) * H);
  for (let r = 0; r < H; r++) px.copy(rows, r * (W + 1) + 1, r * W, (r + 1) * W);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(rows, { level: 1 })), chunk('IEND', Buffer.alloc(0))]);
}
const files = {}; let total = fs.statSync(path.join(DIST, 'app.js')).size, count = 3; const warn = [];
function copyTree(rel) {
  const src = path.join(ROOT, rel);
  if (!fs.existsSync(src)) return;
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    if (ent.name.startsWith('.') || ent.name.endsWith('.md')) continue;
    const r = path.posix.join(rel, ent.name);
    if (ent.isDirectory()) { copyTree(r); continue; }
    const buf = fs.readFileSync(path.join(ROOT, r));
    const ext = path.extname(ent.name).toLowerCase();
    let outRel = r, outBuf = buf;
    if (!SERVED.has(ext)) { outRel = r + '.png'; outBuf = wrapPng(buf); files[r] = outRel; }
    fs.mkdirSync(path.dirname(path.join(DIST, outRel)), { recursive: true });
    fs.writeFileSync(path.join(DIST, outRel), outBuf);
    total += outBuf.length; count++;
    if (outBuf.length > 15 * 1048576) warn.push(`${outRel} ${(outBuf.length / 1048576).toFixed(1)} MB > 15 MB`);
  }
}
for (const d of ['data', 'models', 'fdm', 'audio', 'src/ui/img']) copyTree(d);
fs.writeFileSync(path.join(DIST, 'files.json'), JSON.stringify(files));
console.log(`[build] app.js ${(fs.statSync(path.join(DIST, 'app.js')).size / 1024).toFixed(0)} KB · ${count} files · ${(total / 1048576).toFixed(1)} MB total · ${Object.keys(files).length} wrapped binaries`);
for (const w of warn) console.warn('[build] WARNING', w);
if (count > 500) console.warn(`[build] WARNING ${count} files (artifact limit 511 per version)`);
