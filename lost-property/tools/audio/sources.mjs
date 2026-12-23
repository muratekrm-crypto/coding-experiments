// Finds, checks and decodes the recordings. Names: "fs:12345" is a clip of FSD50K, "pack/file.ogg" a file of a pack in sources.json.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { SR } from './dsp.mjs';
export const LIST = JSON.parse(fs.readFileSync(new URL('./sources.json', import.meta.url), 'utf8')), CC0 = 'http://creativecommons.org/publicdomain/zero/1.0/';

export const fileOf = (dir, name) => name.startsWith('fs:') ? path.join(dir, 'fs', name.slice(3) + '.wav') : path.join(dir, name);
/** The entry of a clip in the metadata of the dataset. Throws unless it is public domain. */
export function clip(dir, id) {
  clip.meta ??= ['dev', 'eval'].map(split => [split, JSON.parse(fs.readFileSync(path.join(dir, 'info', split + '.json'), 'utf8'))]);
  for (const [split, m] of clip.meta) if (m[id]) { if (m[id].license !== CC0) throw new Error(`clip ${id} is not CC0 but ${m[id].license}`); return { split, title: m[id].title, author: m[id].uploader }; }
  throw new Error(`clip ${id} is not in the dataset`);
}
/** Title, author and page for the credits. */
export function credit(dir, name) { if (name.startsWith('fs:')) { const id = name.slice(3), c = clip(dir, id); return { ...c, page: LIST.fsd50k.page.replace('{id}', id) }; } const p = LIST.oga[name.split('/')[0]]; if (!p) throw new Error(`unknown pack: ${name}`); return { title: `${path.basename(name)}, from "${p.title}"`, author: p.author, page: p.page }; }

/** Returns load(name) → mono Float32Array at 44.1 kHz. load.used is filled with every name that was asked for. */
export function loader(dir) {
  const cache = new Map(), load = (name) => {
    load.used.add(name); if (cache.has(name)) return cache.get(name); if (name.startsWith('fs:')) clip(dir, name.slice(3));
    const r = spawnSync('ffmpeg', ['-v', 'error', '-i', fileOf(dir, name), '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); if (r.status !== 0) throw new Error(`${name} cannot be read: ${r.stderr}`);
    const x = new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + (r.stdout.length & ~3))); cache.set(name, x); return x;
  };
  load.used = new Set(); return load;
}
