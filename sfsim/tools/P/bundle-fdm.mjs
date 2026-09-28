// Bundle the JSBSim aircraft XML (patched, minified) for the app.
//   node tools/P/bundle-fdm.mjs            -> fdm/aircraft.json  (index)  +  fdm/aircraft-<id>.json (files per aircraft)
// Index format: { version, jsbsim, aircraft: { <id>: { model, file, bytes, origin } } }
// Per-aircraft: { model, files: { 'aircraft/<model>/<model>.xml': text, 'engine/x.xml': text, ... } } (MEMFS root /fdm)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCES, aircraftFiles, minifyXml } from './fdm-sources.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'fdm');
fs.mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const indexPath = path.join(OUT, 'aircraft.json');
const index = fs.existsSync(indexPath) ? JSON.parse(fs.readFileSync(indexPath, 'utf8')) : { version: 1, aircraft: {} };
index.version = 1;
index.jsbsim = '1.3.2.dev1';
for (const id of Object.keys(SOURCES)) {
  if (only.length && !only.includes(id)) continue;
  const files = aircraftFiles(id);
  const min = {};
  let raw = 0, small = 0;
  for (const [rel, text] of Object.entries(files)) { raw += text.length; min[rel] = minifyXml(text); small += min[rel].length; }
  const file = `fdm/aircraft-${id}.json`;
  const json = JSON.stringify({ model: SOURCES[id].model, files: min });
  fs.writeFileSync(path.join(ROOT, file), json);
  index.aircraft[id] = { model: SOURCES[id].model, file, bytes: json.length, origin: SOURCES[id].origin };
  console.log(`[bundle-fdm] ${id}: ${Object.keys(files).length} files, ${(raw / 1024).toFixed(0)} KB -> ${(json.length / 1024).toFixed(0)} KB`);
}
fs.writeFileSync(indexPath, JSON.stringify(index, null, 1));
let total = 0;
for (const f of fs.readdirSync(OUT)) total += fs.statSync(path.join(OUT, f)).size;
console.log(`[bundle-fdm] fdm/ total ${(total / 1048576).toFixed(2)} MB (budget 5 MB)`);
