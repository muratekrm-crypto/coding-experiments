// Bundles src/ into dist/tiny-flight.js (loaded by index.html) and writes a single self-contained HTML file.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const out = path.join(root, 'dist', 'tiny-flight.js');
await esbuild.build({
  entryPoints: [path.join(root, 'src', 'main.js')],
  bundle: true, format: 'iife', minify: true, target: 'es2020', outfile: out,
  loader: { '.glb': 'base64' }, legalComments: 'none', logLevel: 'warning',
  banner: { js: '/* Tiny Flight — bundled with three.js r186 (MIT). Cesium Air model: CesiumGS sample data (Apache-2.0). */' },
});
const js = fs.readFileSync(out, 'utf8').replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const tag = '<script src="./dist/tiny-flight.js"></script>';
if (!html.includes(tag)) throw new Error('index.html must load ' + tag);
const single = html.replace(tag, () => '<script>' + js + '</script>');
const target = process.argv[2] || path.join(root, 'dist', 'tiny-flight.html');
fs.writeFileSync(target, single);
console.log('bundle', (fs.statSync(out).size / 1024).toFixed(0), 'KB ->', target, (fs.statSync(target).size / 1024).toFixed(0), 'KB');
