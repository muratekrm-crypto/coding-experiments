#!/usr/bin/env node
// Builds dist/thunder-speedway.html — one self-contained file. Three.js and the
// game are inlined as CLASSIC scripts (no import maps, no data:-URI modules),
// so the file works under strict CSPs that only allow inline scripts.
// Run: node build.js    Optional: node build.js --artifact <path> for a
// body-only variant (for hosts that wrap content in their own document shell).
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const ORDER = ['util.js', 'track.js', 'car.js', 'physics.js', 'ai.js', 'audio.js', 'hud.js', 'main.js'];

// ESM three.module.min.js → classic script exposing window.THREE
let three = fs.readFileSync(path.join(ROOT, 'vendor/three.module.min.js'), 'utf8');
const exportRe = /export\s*\{([^{}]*)\}\s*;?/g;
const names = [];
three = three.replace(exportRe, (m, body) => {
  for (const part of body.split(',')) {
    const bits = part.trim().split(/\s+as\s+/);
    if (!bits[0]) continue;
    names.push(bits.length === 2 ? `${bits[1].trim()}:${bits[0].trim()}` : `${bits[0].trim()}:${bits[0].trim()}`);
  }
  return '';
});
if (!names.length) throw new Error('no exports found in three.module.min.js');
const threeClassic = `(function(){'use strict';\n${three}\nwindow.THREE={${names.join(',')}};\n})();`;

let game = '';
for (const f of ORDER) {
  const src = fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
  game += '\n// ==== src/' + f + ' ====\n' + src
    .replace(/^import .*$/gm, '')
    .replace(/^export /gm, '');
}
const gameClassic = `(function(){'use strict';\nvar THREE=window.THREE;\n${game}\n})();`;

let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html = html.replace(/<!--BUILD:IMPORTMAP-->[\s\S]*?<!--\/BUILD:IMPORTMAP-->/,
  () => '<script>' + threeClassic + '</script>');
html = html.replace(/<!--BUILD:GAME-->[\s\S]*?<!--\/BUILD:GAME-->/,
  () => '<script>' + gameClassic + '</script>');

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
