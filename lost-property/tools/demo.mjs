#!/usr/bin/env node
/**
 * Bundles demo/<name>.ts and opens it in a real browser. For builders of single parts.
 *   node tools/demo.mjs kit                                   bundle, open, print console output, take shots/kit.png
 *   node tools/demo.mjs kit --size 1000x1100 --out a.png      size of the window, name of the picture
 *   node tools/demo.mjs kit --do steps.mjs                    steps.mjs exports default async (page, shot) => { …; await shot('b.png') }
 *   node tools/demo.mjs kit --eval "shot([200,100,300])"      run something in the page before the picture
 *   node tools/demo.mjs kit --serve                           only serve, print the address (stop it yourself)
 * Page: 'pageerror' and console.error make the exit code 1. Files under assets/ and strings/ are served at the same path.
 */
import { build } from 'esbuild'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { execSync } from 'node:child_process';
const root = path.resolve(import.meta.dirname, '..'), [name, ...rest] = process.argv.slice(2), opt = {}; for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) opt[rest[i].slice(2)] = rest[i + 1]?.startsWith('--') || rest[i + 1] == null ? true : rest[++i];
if (!name) { console.log('usage: node tools/demo.mjs <name> [--size WxH] [--out file.png] [--do steps.mjs] [--eval js] [--serve]'); process.exit(2); }
const out = path.join(root, 'dist/demo', name); fs.mkdirSync(out, { recursive: true });
const entries = { main: path.join(root, 'demo', name + '.ts') }; for (const w of ['src/render/worker.ts']) if (fs.existsSync(path.join(root, w))) entries.worker = path.join(root, w);
await build({ entryPoints: entries, bundle: true, format: 'esm', outdir: out, sourcemap: 'inline', target: 'es2022', loader: { '.json': 'json', '.glsl': 'text' }, logLevel: 'warning', define: { DEV: 'true' } });
fs.writeFileSync(path.join(out, 'index.html'), `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>${name}</title><style>html,body{margin:0;height:100%;background:#111}</style><body><script type="module" src="main.js"></script></body></html>`);
const types = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.png': 'image/png', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = [path.join(out, u === '/' ? 'index.html' : u), path.join(root, u)].find(p => p.startsWith(root) && fs.existsSync(p) && fs.statSync(p).isFile()); if (!f) { r.writeHead(u === '/favicon.ico' ? 204 : 404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r); }).listen(0);
const url = `http://127.0.0.1:${srv.address().port}/`; if (opt.serve) { console.log(url); await new Promise(() => {}); }
const req = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js')), { chromium } = req('playwright');
const [w, h] = String(opt.size ?? '1920x1080').split('x').map(Number); let bad = 0;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
try {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: Number(opt.dpr ?? 1) });
  page.on('console', m => { const t = m.text(); if (/GL Driver Message/.test(t)) return; if (m.type() === 'error') bad++; console.log(`${m.type()}: ${t}`); }); page.on('pageerror', e => { bad++; console.log('pageerror:', e.message); });
  await page.goto(url); await page.waitForTimeout(300); await page.evaluate(() => window.__huc?.ready?.());
  const shot = async (f, o = {}) => { f = path.resolve(root, f.includes('/') ? f : 'shots/' + f); fs.mkdirSync(path.dirname(f), { recursive: true }); await page.screenshot({ path: f, ...o }); console.log('picture:', f); };
  if (opt.eval) { await page.evaluate(String(opt.eval)); await page.waitForTimeout(150); }
  if (opt.do) await (await import(pathToFileURL(path.resolve(String(opt.do))).href)).default(page, shot); else await shot(String(opt.out ?? name + '.png'));
} finally { await browser.close(); srv.close(); }
process.exit(bad ? 1 : 0);
