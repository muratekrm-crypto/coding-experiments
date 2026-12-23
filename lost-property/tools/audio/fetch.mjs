#!/usr/bin/env node
// Downloads the recordings that set.mjs uses into a folder outside the project, and checks the licence of each at its origin.
//   node tools/audio/fetch.mjs <folder>
// Needs curl and unzip. Nothing that comes down is ever run; packs are unpacked flat, file by file, each into its own folder.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { SR } from './dsp.mjs'; import { set } from './set.mjs'; import { LIST, clip, fileOf } from './sources.mjs';
const dir = path.resolve(process.argv[2] ?? ''); if (!process.argv[2]) { console.log('usage: node tools/audio/fetch.mjs <folder>'); process.exit(2); }
const wait = (ms) => new Promise(r => setTimeout(r, ms)), size = (f) => fs.existsSync(f) ? fs.statSync(f).size : 0;
async function get(url, to) { if (size(to) > 500) return; fs.mkdirSync(path.dirname(to), { recursive: true }); for (let t = 0; t < 5; t++) { const r = spawnSync('curl', ['-sSL', '-m', '600', '-o', to + '.part', '-w', '%{http_code}', url], { encoding: 'utf8' }); if (r.stdout === '200') { fs.renameSync(to + '.part', to); await wait(150); return; } if (/^4(0[134]|10)/.test(r.stdout)) break; await wait(4000 * (t + 1)); } throw new Error(`${url} did not arrive`); }

// Which files? Ask the cut sheet, with silence in place of the recordings.
const names = new Set(), quiet = new Float32Array(30 * SR); for (const [, , takes] of Object.values(set(n => { names.add(n); return quiet; }))) for (const t of takes) t();
for (const s of ['dev', 'eval']) await get(LIST.fsd50k.info.replace('{split}', s), path.join(dir, 'info', s + '.json'));
for (const n of names) if (n.startsWith('fs:')) { const id = n.slice(3), { split } = clip(dir, id); await get(LIST.fsd50k.clips.replace('{split}', split).replace('{id}', id), fileOf(dir, n)); }
for (const pack of new Set([...names].filter(n => !n.startsWith('fs:')).map(n => n.split('/')[0]))) {
  const p = LIST.oga[pack], page = path.join(dir, 'info', pack + '.html'); await get(p.page, page);
  const field = /field-name-field-art-licenses[\s\S]*?<\/ul>|field-name-field-art-licenses[\s\S]{0,1500}/.exec(fs.readFileSync(page, 'utf8'))?.[0] ?? '', licences = [...field.matchAll(/license-name['"]?>\s*([^<]+?)\s*</g)].map(m => m[1]);
  if (licences.length !== 1 || licences[0] !== 'CC0') throw new Error(`${p.page} says: ${licences.join(', ') || 'no licence found'}`);
  for (const url of [p.file].flat()) { const f = path.join(dir, pack, decodeURIComponent(path.basename(url))); await get(url, f); if (f.endsWith('.zip')) spawnSync('unzip', ['-o', '-q', '-j', f, '-d', path.dirname(f)]); }
}
const missing = [...names].filter(n => !size(fileOf(dir, n))); console.log(`${names.size} recordings, all CC0${missing.length ? `; missing: ${missing.join(' ')}` : ''}`); process.exit(missing.length ? 1 : 0);
