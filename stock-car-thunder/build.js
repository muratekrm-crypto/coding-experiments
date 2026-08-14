#!/usr/bin/env node
// Builds dist/thunder-speedway.html — one self-contained file (Three.js inlined
// as a data:URI import map, all game modules concatenated). Run: node build.js
// Optional: node build.js --artifact <path> also emits a body-only variant.
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const ORDER = ['util.js', 'track.js', 'car.js', 'physics.js', 'ai.js', 'audio.js', 'hud.js', 'main.js'];

const three = fs.readFileSync(path.join(ROOT, 'vendor/three.module.min.js'));
const threeURI = 'data:text/javascript;base64,' + three.toString('base64');

let game = "import * as THREE from 'three';\n";
for (const f of ORDER) {
  const src = fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
  game += '\n// ==== src/' + f + ' ====\n' + src
    .replace(/^import .*$/gm, '')
    .replace(/^export /gm, '');
}

let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
html = html.replace(/<!--BUILD:IMPORTMAP-->[\s\S]*?<!--\/BUILD:IMPORTMAP-->/,
  '<script type="importmap">' + JSON.stringify({ imports: { three: threeURI } }) + '</script>');
html = html.replace(/<!--BUILD:GAME-->[\s\S]*?<!--\/BUILD:GAME-->/,
  () => '<script type="module">\n' + game + '\n</script>');

fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
const out = path.join(ROOT, 'dist/thunder-speedway.html');
fs.writeFileSync(out, html);
console.log('wrote', out, (fs.statSync(out).size / 1024 / 1024).toFixed(2) + 'MB');

const ai = process.argv.indexOf('--artifact');
if (ai > -1) {
  // body-only variant for hosts that wrap content in their own document shell
  const styles = html.match(/<style>[\s\S]*?<\/style>/)[0];
  const body = html.match(/<body>([\s\S]*?)<\/body>/)[1];
  const artifact = '<title>Thunder Speedway</title>\n' + styles + '\n' + body;
  fs.writeFileSync(process.argv[ai + 1], artifact);
  console.log('wrote', process.argv[ai + 1]);
}
