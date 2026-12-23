#!/usr/bin/env node
// Downloads the single notes that instruments.mjs uses into a folder outside the project. Refuses everything that is not CC0 in the metadata of the dataset.
//   node tools/music/fetch.mjs <folder>
// Needs curl. Nothing that comes down is ever run.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { LIST, clip, fileOf } from '../audio/sources.mjs'; import { CLIPS } from './instruments.mjs';
const dir = path.resolve(process.argv[2] ?? ''); if (!process.argv[2]) { console.log('usage: node tools/music/fetch.mjs <folder>'); process.exit(2); }
async function get(url, to) { if (fs.existsSync(to) && fs.statSync(to).size > 500) return; fs.mkdirSync(path.dirname(to), { recursive: true }); for (let t = 0; t < 5; t++) { const r = spawnSync('curl', ['-sSL', '-m', '600', '-o', to + '.part', '-w', '%{http_code}', url], { encoding: 'utf8' }); if (r.stdout === '200') { fs.renameSync(to + '.part', to); return; } if (/^4(0[134]|10)/.test(r.stdout)) break; await new Promise(q => setTimeout(q, 4000 * (t + 1))); } throw new Error(`${url} did not arrive`); }
for (const s of ['dev', 'eval']) await get(LIST.fsd50k.info.replace('{split}', s), path.join(dir, 'info', s + '.json'));
const ids = [...new Set(Object.values(CLIPS).flat())]; for (const id of ids) { const { split } = clip(dir, String(id)); await get(LIST.fsd50k.clips.replace('{split}', split).replace('{id}', id), fileOf(dir, 'fs:' + id)); } // clip() throws when the licence is another
console.log(`${ids.length} single notes, all CC0`);
