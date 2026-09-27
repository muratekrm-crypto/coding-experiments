// Production build: bundles src/main.js (+ three.js) into dist/app.js, writes dist/index.html
// with inlined CSS, and copies baked data (data/) to dist/data/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

const result = await esbuild.build({
  entryPoints: [path.join(ROOT, 'src/main.js')],
  bundle: true,
  format: 'esm',
  splitting: false,
  minify: true,
  sourcemap: false,
  target: ['es2022', 'chrome100', 'safari16', 'firefox115'],
  outfile: path.join(DIST, 'app.js'),
  legalComments: 'none',
  metafile: true,
  logLevel: 'info',
});

let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html = html.replace(/<!--IMPORTMAP-->[\s\S]*?<!--\/IMPORTMAP-->/, '');
html = html.replace(/<!--APP-->[\s\S]*?<!--\/APP-->/, '<script type="module" src="app.js"></script>');
const cssPath = path.join(ROOT, 'src/ui/styles.css');
const css = fs.existsSync(cssPath) ? fs.readFileSync(cssPath, 'utf8') : '';
html = html.replace(/<link rel="stylesheet" href="src\/ui\/styles.css">/, `<style>\n${css}\n</style>`);
fs.writeFileSync(path.join(DIST, 'index.html'), html);

const dataDir = path.join(ROOT, 'data');
if (fs.existsSync(dataDir)) {
  fs.cpSync(dataDir, path.join(DIST, 'data'), { recursive: true, filter: (src) => !src.includes(`${path.sep}.`) && !src.endsWith('.md') });
}
// Web-artifact variant: the artifact host wraps the page in its own doctype/html/head/body
// skeleton, so emit the page content only (title + styles + app markup + script).
const bodyMatch = html.match(/<body>([\s\S]*)<\/body>/);
const headStyles = [...html.matchAll(/<style>[\s\S]*?<\/style>/g)].map((m) => m[0]).join('\n');
const title = (html.match(/<title>[\s\S]*?<\/title>/) || ['<title>San Francisco Flight</title>'])[0];
const artifactHtml = `${title}\n${headStyles}\n<style>html,body{height:100%;margin:0;padding:0;background:#05070a;overflow:hidden}</style>\n${bodyMatch ? bodyMatch[1].trim() : ''}\n`;
fs.writeFileSync(path.join(DIST, 'artifact.html'), artifactHtml);

const size = fs.statSync(path.join(DIST, 'app.js')).size;
console.log(`[build] dist/app.js ${(size / 1024).toFixed(0)} KB`);
// Size report for data files (artifact limit: 15 MB per binary file, 64 MB per publish).
let total = size;
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); const st = fs.statSync(p); if (st.isDirectory()) walk(p); else { total += st.size; if (st.size > 15 * 1024 * 1024) console.warn(`[build] WARNING ${p} is ${(st.size / 1048576).toFixed(1)} MB (> 15 MB artifact limit)`); } } };
if (fs.existsSync(path.join(DIST, 'data'))) walk(path.join(DIST, 'data'));
console.log(`[build] total dist payload ${(total / 1048576).toFixed(1)} MB`);
