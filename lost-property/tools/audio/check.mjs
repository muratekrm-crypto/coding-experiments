#!/usr/bin/env node
/**
 * Checks every sound in a real browser, with the game's own engine.   node tools/audio/check.mjs [--list] [--only regex]
 * Files: everything decodes; every take begins within 2 ms (swelling sounds excepted), ends without a step, lies in the loudness window of its class, does not clip; no two takes of an id are alike; under 6 MB.
 * Engine: quiet sounds pass at their own level; nothing clips when everything sounds at once; held sounds are gone after 80 ms, all but 20 dB down and that is the room; no take twice in a row; the stamp ducks the room and only the room;
 *         no error without files, without audio, before the first click.
 * Credits: every recording in set.mjs is listed in docs/credits.md with its page, author and licence.
 */
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import { build } from 'esbuild';
import { SR } from './dsp.mjs'; import { set } from './set.mjs'; import { CLASSES, SHORT, ceiling } from './levels.mjs'; import { LIST } from './sources.mjs';
const root = path.resolve(import.meta.dirname, '../..'), args = process.argv.slice(2), only = args.includes('--only') ? args[args.indexOf('--only') + 1] : '.', list = args.includes('--list'), bad = [], fail = (t) => bad.push(t);
const M = JSON.parse(fs.readFileSync(path.join(root, 'src/audio/sounds.json'), 'utf8'));

// ---- files and credits ----
const dir = path.join(root, 'assets/audio'), files = fs.readdirSync(dir, { withFileTypes: true }).filter(e => e.isFile()).map(e => e.name) /* folders belong to others */, bytes = files.reduce((s, f) => s + fs.statSync(path.join(dir, f)).size, 0);
for (const f of files) if (!Object.values(M.sheets).includes(f)) fail(`assets/audio/${f} belongs to nothing`); if (bytes >= 6e6) fail(`${(bytes / 1e6).toFixed(2)} MB is too much`);
const names = new Set(), quiet = new Float32Array(30 * SR), cut = set(n => { names.add(n); return quiet; }); for (const [, , takes] of Object.values(cut)) for (const t of takes) t();
for (const id of new Set([...Object.keys(cut), ...Object.keys(M.ids)])) if (cut[id]?.[2].length !== M.ids[id]?.takes.length) fail(`${id}: set.mjs and sounds.json differ; build again`);
const credits = fs.existsSync(path.join(root, 'docs/credits.md')) ? fs.readFileSync(path.join(root, 'docs/credits.md'), 'utf8').replace(/\\/g, '').split('\n') : [];
for (const n of names) { const page = n.startsWith('fs:') ? LIST.fsd50k.page.replace('{id}', n.slice(3)) : LIST.oga[n.split('/')[0]].page, line = credits.find(l => l.includes(`](${page})`) && (n.startsWith('fs:') || l.includes(`[${path.basename(n)},`))); if (!line) fail(`credits: ${n} is missing`); else if (!/ · [^·]+ · CC0 1\.0 · /.test(line)) fail(`credits: ${n} has no author or licence`); }

// ---- the browser ----
const js = (await build({ entryPoints: [path.join(root, 'src/audio/index.ts')], bundle: true, format: 'esm', target: 'es2022', define: { DEV: 'true' }, loader: { '.json': 'json' }, write: false, logLevel: 'silent' })).outputFiles[0].text;
const type = { '.mjs': 'text/javascript', '.wav': 'audio/wav', '.mp3': 'audio/mpeg' }, srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!DOCTYPE html><title>check</title>'); } if (u === '/audio.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(js); } const f = path.join(root, u); if (!f.startsWith(root + path.sep) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': type[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
await new Promise(r => srv.once('listening', r));
const { chromium } = createRequire(path.join(execSync('npm root -g').toString().trim(), 'x.js'))('playwright'), browser = await chromium.launch(); let out;
try {
  const page = await browser.newPage(), noise = []; page.on('console', m => noise.push(`${m.type()}: ${m.text()}`)); page.on('pageerror', e => fail(`error in the page: ${e.message}`));
  await page.goto(`http://127.0.0.1:${srv.address().port}/`);
  out = await page.evaluate(async ({ M, CLASSES, only }) => {
    const D = await import('/tools/audio/dsp.mjs'), A = await import('/audio.js'), SR = 44100, re = new RegExp(only), rows = [], engine = {}, dB = (v) => 20 * Math.log10(Math.max(v, 1e-9));
    for (const [name, file] of Object.entries(M.sheets)) {
      let b; try { b = await new OfflineAudioContext(1, 1, SR).decodeAudioData(await (await fetch('/assets/audio/' + file)).arrayBuffer()); } catch (e) { rows.push({ id: file, error: String(e) }); continue; }
      const x = b.getChannelData(0); let mark = 0; for (let i = 0; i < SR * .2; i++) if (x[i] > x[mark]) mark = i; const shift = mark / SR - M.tick; rows.push({ file, shift: shift * 1000, rate: b.sampleRate, channels: b.numberOfChannels });
      for (const [id, s] of Object.entries(M.ids)) if (s.sheet === name && re.test(id)) {
        const takes = s.takes.map(([at, len, g]) => { const a = Math.round((at + shift) * SR); return x.slice(a, a + Math.round(len * SR)).map(v => v * g); }), c = CLASSES[s.class];
        takes.forEach((t, n) => { const p = D.peak(t), edge = Math.round(.0002 * SR); let on = 0; while (on < t.length && Math.abs(t[on]) < p * .05) on++; let half = 0; while (Math.abs(t[half]) < p * .5) half++; let top = 0; while (Math.abs(t[top]) < p * .89) top++; // within 1 dB of the highest sample
          let same = 0; for (let m = 0; m < n; m++) same = Math.max(same, alike(t, takes[m])); const seam = s.loop ? Math.abs(t[0] - t[t.length - 1]) / p : 0, sp = D.spectrum(t.slice(0, 65536));
          rows.push({ id, n: n + 1, cls: s.class, level: s.level, loop: !!s.loop, swell: !!s.swell, len: t.length / SR, onset: on / SR * 1000, half: half / SR * 1000, top: top / SR * 1000, first: dB(Math.abs(t[0]) / p), last: dB(D.peak(t.slice(-edge)) / p), seam, lufs: D.loudness(t, c.win), peak: dB(p), same, centre: sp.centre, body: sp.share(250, 700) }); });
      }
    }
    /** Highest agreement of two takes when shifted against each other by up to 3 ms: 1 is the same recording. */
    function alike(a, b) { const n = Math.min(a.length, b.length, SR / 2 | 0), k = 132; if (Math.abs(a.length - b.length) > .5 * Math.max(a.length, b.length)) return 0; let ea = 0, eb = 0, best = 0; for (let i = k; i < n - k; i++) { ea += a[i] ** 2; eb += b[i] ** 2; } for (let l = -k; l <= k; l++) { let s = 0; for (let i = k; i < n - k; i += 1) s += a[i] * b[i + l]; best = Math.max(best, Math.abs(s)); } return best / Math.sqrt(ea * eb + 1e-20); }

    // The engine, rendered offline. steps: [seconds, function]
    const load = async (f) => (await fetch('/assets/audio/' + f)).arrayBuffer();
    const render = async (sec, steps, setup = {}) => { const ctx = new OfflineAudioContext(2, Math.ceil(sec * SR), SR), a = A.createAudio({ context: ctx, fetch: load, ...setup }); await a.load(); for (const [t, fn] of steps) { const go = () => fn(a, ctx); if (!t) go(); else ctx.suspend(t).then(() => { go(); ctx.resume(); }); } const b = await ctx.startRendering(); return { a, l: b.getChannelData(0), r: b.getChannelData(1) }; };
    const both = (l) => D.loudness(l, .2) + 3; // the two channels together
    const rms = (x, from, to) => { let s = 0; const a = Math.round(from * SR), z = Math.round(to * SR); for (let i = a; i < z; i++) s += x[i] ** 2; return dB(Math.sqrt(s / (z - a))); };
    { // unity: a quiet tone through the music bus
      const { l } = await render(1, [[0, (a, ctx) => { a.addMusic({ tone: { start(c, o, at) { const s = c.createOscillator(), g = c.createGain(); g.gain.value = .05; s.connect(g).connect(o); s.start(at); return { stop() {} }; } } }); a.tune.out.gain.value = 1; a.music('tone'); a.tune.now.gain.gain.cancelScheduledValues(0); a.tune.now.gain.gain.value = 1; }]]); engine.unity = rms(l, .5, .9) - dB(.05 / Math.SQRT2);
    }
    { const ids = A.audioIds.play.filter(i => M.ids[i].class !== 'far').slice(0, 60), { l, r } = await render(3, [[0, a => { for (const i of ids) a.play(i, { force: 1 }); }]]); engine.crowd = dB(Math.max(D.peak(l), D.peak(r))); }
    engine.fall = {}; for (const id of A.audioIds.hold) { const steady = ['watch.tick', 'cat.purr', 'phone.line'].includes(id), { l } = await render(1.6, [...Array(50)].map((_, i) => [i * .016, a => a.hold(id, 1)]).concat([[.8, a => a.hold(id, 0)]]), { bare: true }); engine.fall[id] = [rms(l, .5, .8), rms(l, .88, .96), steady]; }
    { const { l } = await render(1.6, [...Array(50)].map((_, i) => [i * .016, a => a.hold('paper.slide', 1)])); engine.forgotten = [rms(l, .5, .78), rms(l, 1.02, 1.1)]; }
    { const a = A.createAudio({ context: new OfflineAudioContext(1, 1, SR), fetch: load }); let twice = 0; for (const [id, s] of Object.entries(M.ids)) if (s.takes.length > 1) for (let i = 0, last = -1; i < 200; i++) { const n = a.pick(id, s.takes.length); if (n === last) twice++; last = n; } engine.twice = twice; }
    { const room = [0, a => a.room({ weather: 'heavy rain', hour: 10, view: 'window' })], a = await render(5, [room], { seed: 5 }), b = await render(5, [room, [3, e => { e.volume('hands', 0); }], [3.2, e => e.play('stamp.down')]], { seed: 5 }); engine.duck = [rms(b.l, 3.3, 3.42) - rms(a.l, 3.3, 3.42), rms(b.l, 4.6, 5) - rms(a.l, 4.6, 5)]; engine.rain = D.loudness(a.l.slice(SR * 2), 0) ; }
    { const one = await render(1, [[.1, a => a.play('stamp.down')]]); let p = D.peak(one.l), on = 0, top = 0; while (Math.abs(one.l[on]) < p * .1) on++; while (Math.abs(one.l[top]) < p * .89) top++; const many = []; for (let i = 0; i < 5; i++) many.push(both((await render(.7, [[.2, a => a.play('stamp.down')]], { seed: 20 + i })).l)); engine.stamp = { delay: (on / SR - .1) * 1000, rise: (top - on) / SR * 1000, lufs: many.reduce((s, v) => s + v, 0) / many.length }; }
    engine.touch = {}; for (const how of ['take', 'put', 'slide', 'tap']) for (const mat of ['paper', 'card', 'cloth', 'leather', 'wood', 'metal', 'tin', 'silver', 'glass', 'china', 'rubber', 'keys', 'wicker', 'feather']) for (const on of how === 'take' ? ['wood'] : ['wood', 'paper', 'cloth']) { const { l } = await render(.7, [[.2, a => a.touch(mat, how, on)]]); engine.touch[`${how} ${mat} on ${on}`] = [both(l), D.spectrum(l).centre]; }
    // Trouble: no files, no audio, asleep.
    const warned = []; const w = console.warn; console.warn = (t) => warned.push(String(t));
    const use = (a) => { a.play('stamp.down'); a.play('stamp.down'); a.touch('paper', 'put'); a.hold('paper.slide', .5); a.hold('paper.slide', 0); a.write('Some words.', 500)(); a.room({ weather: 'rain', hour: 9, view: 'desk' }); a.music('none'); a.music(null); a.volume('all', .5); a.pause(true); a.pause(false); a.play('person.in'); };
    try { const a = A.createAudio({ fetch: async () => { throw new Error('404'); } }); const keys = []; a.onCaption(k => keys.push(k)); use(a); a.unlock(); await a.load(); await new Promise(r => setTimeout(r, 100)); use(a); engine.missing = { warnings: warned.length, captions: keys.length }; await a.ctx.close(); use(a); } catch (e) { engine.missing = { error: String(e) }; }
    try { const keep = window.AudioContext; window.AudioContext = undefined; const a = A.createAudio({ fetch: load }); a.unlock(); use(a); a.unlock(); window.AudioContext = keep; engine.without = 'ok'; } catch (e) { engine.without = String(e); }
    try { const a = A.createAudio({ fetch: load }); await a.load(); use(a); a.unlock(); use(a); engine.asleep = a.ctx.state; await a.ctx.close(); } catch (e) { engine.asleep = 'error ' + e; }
    console.warn = w; engine.warned = warned; return { rows, engine };
  }, { M, CLASSES, only });
  for (const n of noise) if (/^error/.test(n) && !/404/.test(n)) fail(n);
} finally { await browser.close(); srv.close(); }

const one = (v) => v.toFixed(1).padStart(6); let takes = 0, short = 0;
for (const r of out.rows) {
  if (r.error) { fail(`${r.id} does not decode: ${r.error}`); continue; } if (r.file) { console.log(`${r.file.padEnd(11)} decodes; ${r.shift.toFixed(2)} ms put in front by the decoder`); continue; }
  takes++; const c = CLASSES[r.cls], want = c.lufs + r.level, who = `${r.id} ${r.n}`, atTop = r.peak > ceiling(r.cls, r.level) - 2;
  if (!r.loop && !r.swell && r.onset > 2) fail(`${who} begins after ${r.onset.toFixed(1)} ms`); if (r.swell && r.onset > 900) fail(`${who} begins after ${r.onset.toFixed(0)} ms`);
  if (!r.loop && (r.first > -20 || r.last > -30)) fail(`${who} clicks at an end: ${r.first.toFixed(0)} dB, ${r.last.toFixed(0)} dB`); if (r.loop && r.seam > .35) fail(`${who} has a step in the seam: ${r.seam.toFixed(2)}`);
  if (r.lufs > want + c.tol || (r.lufs < want - c.tol && !(atTop && r.lufs > want - c.tol - SHORT))) fail(`${who} has ${r.lufs.toFixed(1)} LUFS, wanted ${want} ± ${c.tol}`); else if (r.lufs < want - c.tol) short++;
  if (r.peak > 0) fail(`${who} clips: ${r.peak.toFixed(1)} dB`); if (r.same > .9) fail(`${who} is the same as an earlier take (${r.same.toFixed(2)})`);
  if (r.id === 'stamp.down' && (r.top > 5 || r.body < .3)) fail(`${who}: full height after ${r.top.toFixed(1)} ms, ${(r.body * 100).toFixed(0)} % between 250 and 700 Hz`);
  if (list) console.log(`${who.padEnd(20)} ${r.cls.padEnd(5)} ${r.len.toFixed(2).padStart(5)} s  onset${one(r.onset)}  half${one(r.half)} ms  ${one(r.lufs)} LUFS  peak${one(r.peak)}  centre ${r.centre.toFixed(0).padStart(5)} Hz  alike ${r.same.toFixed(2)}`);
}
const e = out.engine; console.log(`${Object.keys(M.ids).length} ids, ${takes} takes, ${short} short clicks under their window but at their highest level; ${names.size} recordings in the credits; ${(bytes / 1e6).toFixed(2)} MB`);
if (Math.abs(e.unity) > .3) fail(`quiet sounds change by ${e.unity.toFixed(2)} dB on their way`); if (e.crowd > -.2) fail(`everything at once reaches ${e.crowd.toFixed(2)} dB`); if (e.twice) fail(`the same take twice in a row, ${e.twice} times`);
for (const [id, [on, after]] of Object.entries(e.fall)) if (after > on - 20) fail(`${id} is only ${(on - after).toFixed(0)} dB down 80 to 160 ms after the hand stops`); if (e.forgotten[1] > e.forgotten[0] - 26) fail('a forgotten held sound goes on');
if (e.duck[0] > -5 || Math.abs(e.duck[1]) > 1) fail(`ducking: ${e.duck.map(one)}`); if (e.stamp.rise > 5) fail(`the stamp needs ${e.stamp.rise.toFixed(1)} ms`);
if (e.missing.error || e.missing.warnings !== Object.keys(M.sheets).length || !e.missing.captions) fail(`without files: ${JSON.stringify(e.missing)} ${e.warned.join(' | ')}`); if (e.without !== 'ok') fail(`without audio: ${e.without}`); if (/error/.test(e.asleep)) fail(e.asleep);
const touch = Object.entries(e.touch), l = touch.map(([, v]) => v[0]), puts = touch.filter(([k]) => /^put.* on wood/.test(k)).map(([, v]) => v[0]), mean = puts.reduce((s, v) => s + v, 0) / puts.length, over = e.stamp.lufs - mean; if (over < 4) fail(`the stamp is only ${over.toFixed(1)} dB above things that are put down`); console.log(`engine: quiet sounds ${e.unity.toFixed(2)} dB; everything at once ${e.crowd.toFixed(1)} dBFS; stamp ${e.stamp.lufs.toFixed(1)} LUFS with room, ${over.toFixed(1)} dB above putting things on wood; first sound after ${e.stamp.delay.toFixed(1)} ms, full height ${e.stamp.rise.toFixed(1)} ms later; room under the stamp ${e.duck[0].toFixed(1)} dB; touches ${Math.min(...l).toFixed(0)} to ${Math.max(...l).toFixed(0)} LUFS`);
console.log(`held sounds, dB down after 80 ms: ${Object.entries(e.fall).map(([i, [a, b]]) => `${i} ${(a - b).toFixed(0)}`).join(', ')}`); if (list) for (const [k, [a, b]] of touch) console.log(`${k.padEnd(28)} ${a.toFixed(1)} LUFS  centre ${b.toFixed(0)} Hz`);
if (bad.length) { console.error(`\n${bad.length} problems:\n  ${bad.join('\n  ')}`); process.exit(1); } console.log('all right');
