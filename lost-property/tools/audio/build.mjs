#!/usr/bin/env node
// Cuts, levels and packs all sounds.   node tools/audio/build.mjs <folder filled by fetch.mjs> [--only regex  prints numbers, writes nothing]
// Writes assets/audio/*.{wav,mp3}, src/audio/sounds.json and the section "Sound" of docs/credits.md. Needs ffmpeg.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { SR, hp, around, peak, scale, softClip, loudness, dB, buf, add, TAU } from './dsp.mjs'; import { set } from './set.mjs'; import { CLASSES, SHORT, ceiling } from './levels.mjs'; import { credit, loader } from './sources.mjs';
const root = path.resolve(import.meta.dirname, '../..'), dir = path.resolve(process.argv[2] ?? ''), only = process.argv[3] === '--only' ? new RegExp(process.argv[4]) : null; if (!process.argv[2]) { console.log('usage: node tools/audio/build.mjs <folder> [--only regex]'); process.exit(2); }

const RATE = { strike: 0, touch: 112, desk: 112, hold: 96, room: 64, rain: 80, wind: 56, tram: 64 }; // kbit/s; 0 is wav
const TOP = .8, GAP = .06, PAD = .06, TICK = .05; // highest sample in a file; silence between takes; how far a loop runs on past its ends; where the mark sits

/** Cuts off what lies before and after. `rise`: at most so many seconds until the sound has reached half its height, so that the ear does not wait for the hand. */
function trim(x, o, rise) {
  x = hp(x, 55); const p = peak(x), floor = p * (o.swell ? .008 : o.soft ? .06 : .1); if (!(p > 0)) throw new Error('silence');
  let half = 0; while (Math.abs(x[half]) < p * .5) half++; let a = o.swell ? 0 : Math.max(0, half - Math.round(rise * SR)); while (Math.abs(x[a]) < floor) a++; a = Math.max(0, a - Math.round(.0008 * SR));
  let z = x.length; const w = Math.round(.01 * SR), low = p * (o.swell ? .006 : .005); for (; z > a + w; z -= w) { let e = 0; for (let i = z - w; i < z; i++) e += x[i] ** 2; if (Math.sqrt(e / w) > low) break; }
  let y = x.slice(a, z); if (o.max && y.length > o.max * SR) y = y.slice(0, Math.round(o.max * SR));
  const i = Math.round((o.soft || o.swell ? .001 : .0005) * SR), out = Math.round(Math.min(.04, y.length / SR * .25) * SR);
  for (let k = 0; k < i; k++) y[k] *= Math.sin(k / i * Math.PI / 2) ** 2; for (let k = 0; k < out; k++) y[y.length - 1 - k] *= Math.sin(k / out * Math.PI / 2) ** 2;
  return y;
}
/** Brings a take to its loudness, but never above the highest sample its class allows. High thin peaks are bent by BEND dB at the most. A dry click therefore stays quieter than a rustle, as it does on a table. */
const BEND = 4;
function level(x, cls, more) {
  const c = CLASSES[cls], want = c.lufs + more, top = dB(ceiling(cls, more)); scale(x, dB(want - loudness(x, c.win))); let bent = 0;
  for (let t = 0; t < 5; t++) { const p = peak(x); if (p <= top * 1.001) break; const over = Math.max(0, 20 * Math.log10(p / top)), room = BEND - bent; if (over > room) scale(x, dB(room - over)); if (room > .05) { bent += Math.min(over, room); softClip(x, top * .6, top); scale(x, Math.max(1, dB(want - loudness(x, c.win)))); } }
  if (peak(x) > top) scale(x, top / peak(x));
  const g = peak(x) / TOP; return { x: scale(x, 1 / g), gain: g, bent, lufs: loudness(x, c.win) + 20 * Math.log10(g), want };
}

const load = loader(dir), uses = new Map(), list = [], S = set(load); load.used.clear();
for (const [id, [cls, more, takes, o = {}]] of Object.entries(S)) {
  if (only && !only.test(id)) continue; const sheet = o.sheet ?? (cls === 'loop' ? 'hold' : /^(put|tap|on)\./.test(id) ? 'strike' : /^(take|slide)\./.test(id) ? 'touch' : 'desk');
  load.used.clear(); const out = takes.map((t, i) => { try { return level(o.loop ? around(t(), x => hp(x, 50)) : trim(t(), o, o.rise ?? (sheet === 'touch' ? .04 : !o.soft ? .006 : sheet === 'strike' ? .025 : 9)), cls, more); } catch (e) { throw new Error(`${id} take ${i + 1}: ${e.message}`); } });
  for (const n of load.used) uses.set(n, [...(uses.get(n) ?? []), id]); list.push({ id, cls, more, sheet, loop: !!o.loop, soft: !!o.soft, swell: !!o.swell, out });
  if (only) out.forEach((t, i) => console.log(`${id} ${i + 1}: ${(t.x.length / SR).toFixed(2)} s, wanted ${t.want}, got ${t.lufs.toFixed(1)}, peak ${(20 * Math.log10(t.gain * TOP)).toFixed(1)} dB, bent ${t.bent.toFixed(1)}`));
}
for (const t of list) for (const [i, x] of t.out.entries()) if (x.want - x.lufs > SHORT * .8) console.log(`! ${t.id} ${i + 1}: ${x.lufs.toFixed(1)} LUFS, wanted ${x.want}`);
if (only) process.exit(0);
// Recordings that go into textures are read while the cut sheet is being laid out.
const EAGER = { 'paper.slide': ['fs:82383', 'fs:82380', 'fs:82372', 'rd-100/paper_03.ogg', 'fs:82370'], 'cloth.handle': ['kenney-rpg/cloth1.ogg', 'kenney-rpg/cloth2.ogg', 'kenney-rpg/cloth4.ogg', 'fs:13849', 'fs:14186'], turn: ['kenney-rpg/handleSmallLeather.ogg', 'kenney-rpg/handleSmallLeather2.ogg', 'fs:127555'], 'watch.tick': ['fs:117280', 'fs:256212'] };
for (const [id, names] of Object.entries(EAGER)) for (const n of names) if (!uses.get(n)?.includes(id)) uses.set(n, [...(uses.get(n) ?? []), id]);

const wavFile = (x, f) => { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2); fs.writeFileSync(f, b); };
const assets = path.join(root, 'assets/audio'), manifest = { note: 'Written by tools/audio/build.mjs. Do not edit. Takes: [start in s, length in s, gain].', tick: TICK, sheets: {}, ids: {} }, r3 = (v) => Math.round(v * 1e5) / 1e5; let total = 0;
fs.mkdirSync(assets, { recursive: true }); for (const f of fs.readdirSync(assets)) if (/\.(mp3|wav)$/.test(f)) fs.rmSync(path.join(assets, f));
for (const sheet of Object.keys(RATE)) {
  const mine = list.filter(t => t.sheet === sheet); let at = .25; const parts = [];
  for (const t of mine) manifest.ids[t.id] = { class: t.cls, level: t.more, sheet, ...(t.loop && { loop: true }), ...(t.swell && { swell: true }), takes: t.out.map(({ x, gain }) => { const pad = t.loop ? PAD : 0, start = Math.ceil((at + pad) * SR) / SR; parts.push([x, start, t.loop]); at = start + x.length / SR + pad + GAP; return [r3(start), r3(x.length / SR), r3(gain)]; }) };
  const all = buf(at + .1), tick = Math.round(TICK * SR); for (let i = -20; i <= 20; i++) all[tick + i] = .7 * Math.cos(i / 20 * Math.PI / 2) ** 2 * Math.cos(TAU * i / 40); // the mark: its highest sample tells the engine how much silence the decoder put in front
  for (const [x, start, loop] of parts) { add(all, x, start); if (loop) { const n = Math.round(PAD * SR), s = Math.round(start * SR); for (let i = 0; i < n; i++) { const f = i < 200 ? 1 : (n - i) / (n - 200); all[s - 1 - i] = x[x.length - 1 - i] * f; all[s + x.length + i] = x[i] * f; } } }
  const wav = path.join(assets, sheet + '.wav'), mp3 = path.join(assets, sheet + '.mp3'); wavFile(all, wav); let f = wav;
  if (RATE[sheet]) { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-b:a', RATE[sheet] + 'k', '-ac', '1', '-map_metadata', '-1', '-compression_level', '0', mp3], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(r.stderr); fs.rmSync(wav); f = mp3; }
  manifest.sheets[sheet] = path.basename(f); const size = fs.statSync(f).size; total += size; console.log(`${path.basename(f).padEnd(12)} ${mine.length.toString().padStart(3)} ids ${at.toFixed(1).padStart(6)} s ${(size / 1024).toFixed(0).padStart(5)} KB`);
}
fs.writeFileSync(path.join(root, 'src/audio/sounds.json'), JSON.stringify(manifest, null, 1).replace(/\[\s+([\d.]+),\s+([\d.]+),\s+([\d.]+)\s+\]/g, '[$1, $2, $3]').replace(/\{\s+"class"([^[\]{}]*?)"takes"/g, (m) => m.replace(/\s+/g, ' ')) + '\n');
console.log(`${list.length} ids, ${list.reduce((s, t) => s + t.out.length, 0)} takes, ${(total / 1048576).toFixed(2)} MB`);

// Credits: only the section "Sound"; the rest of the file belongs to others.
const md = path.join(root, 'docs/credits.md'), code = list.filter(t => ![...uses.values()].some(u => u.includes(t.id))).map(t => t.id), lines = [...uses].map(([n, ids]) => ({ n, ids, ...credit(dir, n) })).sort((a, b) => a.author.localeCompare(b.author) || a.n.localeCompare(b.n, 'en', { numeric: true }));
const esc = (s) => s.replace(/([[\]_*`|<>])/g, '\\$1'), section = `## Sound\n\nAll recordings are in the public domain by dedication: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Thank you to everyone who gave them away. The clips from freesound.org were taken from the collection [FSD50K](https://zenodo.org/record/4060432), where each one has its licence noted. All were cut, filtered and levelled.\nMade by code alone (\`tools/audio/set.mjs\`): ${code.map(c => `\`${c}\``).join(', ')}, and the reverberation of the room.\nThis section is written by \`tools/audio/build.mjs\`.\n\n${lines.map(l => `- [${esc(l.title)}](${l.page}) · ${esc(l.author)} · CC0 1.0 · in ${l.ids.map(i => `\`${i}\``).join(', ')}`).join('\n')}\n`;
const old = fs.existsSync(md) ? fs.readFileSync(md, 'utf8') : '# Credits\n\n', m = /^## Sound\n[\s\S]*?(?=^## |$(?![\s\S]))/m; fs.writeFileSync(md, m.test(old) ? old.replace(m, () => section + (/^## Sound\n[\s\S]*?^## /m.test(old) ? '\n' : '')) : old.replace(/\s*$/, '\n\n') + section);
