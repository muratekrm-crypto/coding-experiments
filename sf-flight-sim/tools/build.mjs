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
const size = fs.statSync(path.join(DIST, 'app.js')).size;
console.log(`[build] dist/app.js ${(size / 1024).toFixed(0)} KB`);
