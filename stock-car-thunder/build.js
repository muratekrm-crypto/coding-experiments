#!/usr/bin/env node
// Builds dist/thunder-speedway.html — one self-contained file. Three.js, the
// glTF loader, any real car models from models/, and the game are inlined as
// CLASSIC scripts (no import maps, no data:-URI modules), so the file works
// under strict CSPs that only allow inline scripts.
// Run: node build.js    Optional: node build.js --artifact <path> for a
// body-only variant (for hosts that wrap content in their own document shell).
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const ORDER = ['util.js', 'track.js', 'car.js', 'physics.js', 'ai.js', 'audio.js', 'hud.js', 'models.js', 'main.js'];
const MODEL_BUDGET = 11 * 1024 * 1024; // raw bytes of models embedded (≈15 MB as base64)

// ---- ESM three.module.min.js → classic script exposing window.THREE ---------
let three = fs.readFileSync(path.join(ROOT, 'vendor/three.module.min.js'), 'utf8');
const names = [];
three = three.replace(/export\s*\{([^{}]*)\}\s*;?/g, (m, body) => {
  for (const part of body.split(',')) {
    const bits = part.trim().split(/\s+as\s+/);
    if (!bits[0]) continue;
    names.push(bits.length === 2 ? `${bits[1].trim()}:${bits[0].trim()}` : `${bits[0].trim()}:${bits[0].trim()}`);
  }
  return '';
});
if (!names.length) throw new Error('no exports found in three.module.min.js');
const threeClassic = `(function(){'use strict';\n${three}\nwindow.THREE={${names.join(',')}};\n})();`;

// ---- ESM addons (BufferGeometryUtils + GLTFLoader) → classic ---------------
function importsToDestructure(src) {
  return src
    .replace(/import\s*\{([^}]*)\}\s*from\s*'three'\s*;/g, (m, list) =>
      'const {' + list.split(',').map(s => s.trim()).filter(Boolean)
        .map(s => s.replace(/\s+as\s+/, ': ')).join(', ') + '} = THREE;')
    .replace(/^import .*$/gm, '');
}
let bgu = importsToDestructure(fs.readFileSync(path.join(ROOT, 'vendor/BufferGeometryUtils.js'), 'utf8'))
  .replace(/^export function/gm, 'function')
  .replace(/export\s*\{[^}]*\}\s*;?/g, '');
let gltf = importsToDestructure(fs.readFileSync(path.join(ROOT, 'vendor/GLTFLoader.js'), 'utf8'))
  .replace(/export\s*\{\s*GLTFLoader\s*\}\s*;?/, 'window.GLTFLoader = GLTFLoader;');
const loadersClassic = `(function(){'use strict';var THREE=window.THREE;
var __bgu=(function(){${bgu}\nreturn {toTrianglesDrawMode};})();
(function(){var toTrianglesDrawMode=__bgu.toTrianglesDrawMode;${gltf}})();
})();`;

// ---- real car models from models/manifest.json ----------------------------
let modelsScript = '';
const manifestPath = path.join(ROOT, 'models/manifest.json');
if (fs.existsSync(manifestPath)) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const files = {};
  let used = 0;
  const cars = [];
  for (const car of manifest.cars || []) {
    const fp = path.join(ROOT, 'models', car.file || '');
    if (!car.file || !fs.existsSync(fp)) { console.warn('model missing, skipped:', car.file); continue; }
    if (!/\.glb$/i.test(car.file)) { console.warn(`only self-contained .glb files can be embedded; pack it first (node tools/pack-glb.js): ${car.file}`); continue; }
    const size = fs.statSync(fp).size;
    if (used + size > MODEL_BUDGET) { console.warn(`model over embed budget, skipped in single-file build: ${car.file} (${(size / 1048576).toFixed(1)} MB)`); continue; }
    files[car.file] = fs.readFileSync(fp).toString('base64');
    used += size;
    cars.push(car);
    console.log('embedded model', car.file, (size / 1048576).toFixed(2) + 'MB');
  }
  if (cars.length) {
    const pack = { manifest: { cars }, files };
    modelsScript = '<script>window.THUNDER_MODELS=' + JSON.stringify(pack).replace(/<\/script/gi, '<\\/script') + ';</script>\n';
  }
}

// ---- game modules → classic --------------------------------------------------
let game = '';
for (const f of ORDER) {
  const src = fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
  game += '\n// ==== src/' + f + ' ====\n' + src
    .replace(/^import .*$/gm, '')
    .replace(/^export /gm, '');
}
const gameClassic = `(function(){'use strict';\nvar THREE=window.THREE;var GLTFLoader=window.GLTFLoader;\n${game}\n})();`;

let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html = html.replace(/<!--BUILD:IMPORTMAP-->[\s\S]*?<!--\/BUILD:IMPORTMAP-->/,
  () => '<script>' + threeClassic + '</script>\n<script>' + loadersClassic + '</script>');
html = html.replace(/<!--BUILD:GAME-->[\s\S]*?<!--\/BUILD:GAME-->/,
  () => modelsScript + '<script>' + gameClassic + '</script>');

fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
const out = path.join(ROOT, 'dist/thunder-speedway.html');
fs.writeFileSync(out, html);
console.log('wrote', out, (fs.statSync(out).size / 1024 / 1024).toFixed(2) + 'MB');

const ai = process.argv.indexOf('--artifact');
if (ai > -1) {
  const styles = html.match(/<style>[\s\S]*?<\/style>/)[0];
  const body = html.match(/<body>([\s\S]*?)<\/body>/)[1];
  const artifact = '<title>Thunder Speedway</title>\n' + styles + '\n' + body;
  fs.writeFileSync(process.argv[ai + 1], artifact);
  console.log('wrote', process.argv[ai + 1]);
}
