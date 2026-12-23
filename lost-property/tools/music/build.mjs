#!/usr/bin/env node
// Makes the notes of the music: cuts, tunes, dresses, levels and packs them.   node tools/music/build.mjs <folder filled by fetch.mjs> [--only piano,reed  writes nothing, prints numbers]
// Writes assets/audio/music/*.mp3, src/audio/music/notes.json and the section "Music" of docs/credits.md. Needs ffmpeg. The same recordings always give the same files.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { SR, TAU, buf, add, peak, scale, loudness, envelope, dB } from './dsp.mjs'; import { band, CLIPS } from './instruments.mjs'; import { credit, loader } from '../audio/sources.mjs';
const root = path.resolve(import.meta.dirname, '../..'), dir = path.resolve(process.argv[2] ?? ''), only = process.argv[3] === '--only' ? process.argv[4].split(',') : null; if (!process.argv[2]) { console.log('usage: node tools/music/build.mjs <folder> [--only names]'); process.exit(2); }

const RATE = { piano: 80, vibes: 72, zither: 88, bars: 96, tin: 96, reed: 72, horn: 72, pipe: 72, fiddle: 72, hands: 64 }; // kbit/s, mono
const TOP = .8, GAP = .06, MARK = .05, LEVEL = -20; // highest sample in a file; silence between notes; where the mark sits; loudness in LUFS (400 ms) that every note has at full strength once its gain is applied
const r4 = (v) => Math.round(v * 1e4) / 1e4, sheets = {}, notes = {}; let total = 0;
const wavFile = (x, f) => { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2); fs.writeFileSync(f, b); };

const load = loader(dir), all = band(load), out = path.join(root, 'assets/audio/music'); if (!only) { fs.mkdirSync(out, { recursive: true }); for (const f of fs.readdirSync(out)) if (/\.(mp3|wav)$/.test(f)) fs.rmSync(path.join(out, f)); }
for (const [name, list] of Object.entries(all)) {
  if (only && !only.includes(name)) continue; let at = .25; const parts = [], rows = [];
  for (const n of list) {
    const p = peak(n.x), l = loudness(n.x, .4), e = envelope(n.x, 6), m = Math.max(...e.slice(0, 700)), lag = e.findIndex(v => v > m * .4) / 1000; scale(n.x, TOP / p);
    const gain = name === 'hands' ? dB(-34 - loudness(n.x, .2)) : dB(LEVEL - (l + 20 * Math.log10(TOP / p))); // hands: far below any note
    rows.push([n.midi, r4(at), r4(n.x.length / SR), r4(gain), r4(lag)]); parts.push([n.x, at]); at = Math.ceil((at + n.x.length / SR + GAP) * 1000) / 1000;
  }
  const x = buf(at + .1), t = Math.round(MARK * SR); for (let i = -20; i <= 20; i++) x[t + i] = .7 * Math.cos(i / 20 * Math.PI / 2) ** 2 * Math.cos(TAU * i / 40); // the mark: its highest sample tells the player how much silence the decoder put in front
  for (const [y, s] of parts) add(x, y, s);
  if (only) { rows.forEach(r => console.log(name, ...r)); continue; }
  const wav = path.join(out, name + '.wav'), mp3 = path.join(out, name + '.mp3'); wavFile(x, wav); const q = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-b:a', RATE[name] + 'k', '-ac', '1', '-map_metadata', '-1', '-compression_level', '0', mp3], { encoding: 'utf8' }); if (q.status !== 0) throw new Error(q.stderr); fs.rmSync(wav);
  const size = fs.statSync(mp3).size; total += size; sheets[name] = name + '.mp3'; notes[name] = rows; console.log(`${name.padEnd(8)} ${String(rows.length).padStart(3)} notes ${at.toFixed(1).padStart(6)} s ${(size / 1024).toFixed(0).padStart(5)} KB`);
}
if (only) process.exit(0);
fs.writeFileSync(path.join(root, 'src/audio/music/notes.json'), JSON.stringify({ note: 'Written by tools/music/build.mjs. Do not edit. Each note: [midi, start in s, length in s, gain, time until it speaks in s].', mark: MARK, sheets, notes }, null, 1).replace(/\[\s+([-\d.]+),\s+([-\d.]+),\s+([-\d.]+),\s+([-\d.]+),\s+([-\d.]+)\s+\]/g, '[$1, $2, $3, $4, $5]') + '\n');
console.log(`${Object.keys(notes).length} instruments, ${(total / 1048576).toFixed(2)} MB`);

// Credits: only the section "Music"; the rest of the file belongs to others.
const md = path.join(root, 'docs/credits.md'), rows = Object.entries(CLIPS).flatMap(([k, ids]) => ids.map(id => ({ k, id, ...credit(dir, 'fs:' + id) }))), esc = (s) => s.replace(/([[\]_*`|<>])/g, '\\$1'), by = {};
for (const c of rows) ((by[c.author] ??= {})[c.k] ??= []).push(c);
const what = { piano: 'piano', vibes: 'vibraphone', zither: 'zither (made from a harpsichord)', bars: 'little steel bars', reed: 'low reed', horn: 'cornet (made from a trumpet)', pipe: 'whistle (made from a flute)', fiddle: 'fiddle', hands: 'keys coming up' };
const section = `## Music\n\nThe music was written for this game and is played by code from single notes. The notes are recordings in the public domain by dedication: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), taken from the collection [FSD50K](https://zenodo.org/record/4060432), where each one has its licence noted. Thank you to everyone who gave them away. All were cut, tuned and filtered. The tin tines, the breath and the reverberation of the room are arithmetic.\nThis section is written by \`tools/music/build.mjs\`.\n\n${Object.entries(by).map(([a, ks]) => `- ${esc(a)} · CC0 1.0 · ${Object.entries(ks).map(([k, cs]) => `${what[k]}: ${cs.map(c => `[${esc(c.title.replace(/\s*\(.*?\)\s*$/, '').replace(/\.(wav|aif|aiff|WAV)$/, ''))}](${c.page})`).join(', ')}`).join(' · ')}`).join('\n')}\n`;
const old = fs.existsSync(md) ? fs.readFileSync(md, 'utf8') : '# Credits\n\n', m = /^## Music\n[\s\S]*?(?=^## |$(?![\s\S]))/m; fs.writeFileSync(md, m.test(old) ? old.replace(m, () => section + (/^## Music\n[\s\S]*?^## /m.test(old) ? '\n' : '')) : old.replace(/\s*$/, '\n\n') + section);
