/**
 * Everything the music has to keep, measured in a real browser.   node tools/demo.mjs music --do demo/music.steps.mjs
 * Short pieces to listen to are written to shots/music/. SKIP=credits,run leaves parts out.
 */
import fs from 'node:fs'; import path from 'node:path';
import { IDS, PHRASES } from '../src/audio/music/piece.ts';
import { clashes, days, gathering, givenAway, harmony, pairs, programmes, shuffled } from '../tools/music/score.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, 'shots/music'), skip = (process.env.SKIP ?? '').split(','); let bad = 0, n = 0;
const ok = (good, what, value = '') => { n++; if (!good) bad++; console.log(`${good ? '  ok ' : 'FAIL '} ${what}${value === '' ? '' : `: ${value}`}`); }, f1 = v => v.toFixed(1), within = (v, a, b) => v >= a && v <= b;

export default async (page) => {
  const heardErrors = []; page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') heardErrors.push(m.text()); }); page.on('pageerror', e => heardErrors.push(String(e))); fs.mkdirSync(OUT, { recursive: true });
  const render = (s, a, seed = 1, only) => page.evaluate(([s, a, d, o]) => bench.render(s, a, d, o ?? undefined), [s, a, seed, only]), measure = (a = 0, b = 1e6) => page.evaluate(([a, b]) => bench.measure(a, b), [a, b]), top = (a, b) => page.evaluate(([a, b]) => bench.top(a, b), [a, b]);
  const keep = async (name, a = 0, b = 1e6) => fs.writeFileSync(path.join(OUT, name + '.wav'), Buffer.from(await page.evaluate(([a, b]) => bench.wav(a, b), [a, b]), 'base64')), part = (name, f) => skip.includes(name) ? null : (console.log(`\n${name}`), f());

  await part('score', async () => {
    const p = pairs(); ok(!p.bad.length, `${p.n} pairs of places: no two phrases rub at home`, p.bad.join('; ')); console.log(`       ${p.apart.length} pairs of second places are kept apart by the code`); ok(!harmony().length, 'phrases and lines agree with the ground', harmony().join('; ')); ok(!givenAway().length, 'no line of the days gives a phrase away', givenAway().join('; '));
    const d = days(); ok(!d.twice.length && within(d.min, 18, 60) && d.max <= 60, `${d.n} stretches on 12 days and 9 Sundays, none twice, ${d.min.toFixed(0)} to ${d.max.toFixed(0)} s`); ok(!d.clashes.length, 'days: nothing rubs that was not written', d.clashes.slice(0, 3).map(c => `${c.what} ${c.a}/${c.b} ${c.in}`).join('; '));
    let c = [], w = []; for (let s = 1; s <= 200; s++) { const g = gathering(shuffled(s), s, 2 + s % 7); c.push(...clashes(g)); w.push(...Object.values(g.wait)); } ok(!c.length, '200 orders of gathering: nothing rubs', c.length || ''); ok(Math.max(...w) <= 9, `a new part waits ${f1(w.reduce((a, b) => a + b) / w.length)} bars, at most ${Math.max(...w)}`);
    for (const k of ['title', 'run', 'credits']) { let l = 0; for (let s = 1; s <= 30; s++) l += clashes(programmes(s)[k]()).length; ok(!l, `${k}, 30 performances: nothing rubs`, l || ''); }
  });

  await part('phrases', async () => {
    const r = await render(12 * 10, IDS.map((id, i) => [i * 10, 'phrase', id]), 3); for (const [i, id] of IDS.entries()) { const m = await measure(i * 10, i * 10 + 9.9), notes = r.notes.filter(x => x.of === id && x.time >= i * 10 && x.time < i * 10 + 10); ok(within(m.lufs, -36, -28) && m.peak < -12 && notes.length === PHRASES[id].tones.length, id.padEnd(12), `${f1(m.lufs)} LUFS, peak ${f1(m.peak)} dB, first note after ${f1(notes[0].time - i * 10)} s`); }
    await render(12 * 6.5 + 1, IDS.map((id, i) => [i * 6.5, 'phrase', id]), 3); await keep('1-twelve-phrases'); const again = await render(12, [[0, 'phrase', 'camera'], [6, 'phrase', 'camera']], 3), a = again.notes.filter(x => x.of === 'camera'); ok(a.length === 10 && Math.abs((a[4].time - a[0].time) - (a[9].time - a[5].time)) > .02, 'the second time it is played differently');
  });

  await part('gathering', async () => {
    for (const [k, order] of [[...IDS], [...IDS].reverse(), shuffled(5)].entries()) {
      const each = 16, r = await render(each * 12 + 24, order.map((id, i) => [i * each, 'gather', order.slice(0, i + 1)]), 11 + k), m = await measure(), late = order.map((id, i) => Math.min(...r.notes.filter(x => x.of === id).map(x => x.time)) - i * each), lv = [0, 1, 2, 3].map(q => { const v = m.curve.slice(q * each * 3 + 4, (q + 1) * each * 3); return v.reduce((a, b) => a + b, 0) / v.length; }), busy = [0, 1, 2, 3].map(q => r.notes.filter(x => x.time >= q * each * 3 && x.time < (q + 1) * each * 3 && x.of !== 'ground').length);
      console.log(`  order ${k + 1}: ${order.join(' ')}`); ok(late.every(v => v < 24 && v > 0), 'every part comes in', `after ${late.map(v => v.toFixed(0)).join(' ')} s`); ok(m.peak < -3, 'no clipping', `peak ${f1(m.peak)} dB`); ok(busy.every((v, i) => !i || v > busy[i - 1]), 'fuller each time', `song notes per quarter ${busy.join(' ')}, loudness ${lv.map(f1).join(' ')}`); ok(within(m.lufs, -31, -24), 'loudness', `${f1(m.lufs)} LUFS`); if (k === 2) { await render(112, order.map((id, i) => [i * 8, 'gather', [id]]), 13); await keep('4-gathering'); }
    }
    const h = await render(30, [[0, 'gather', IDS.slice(0, 7), true]], 4); ok(new Set(h.notes.map(x => x.of)).size > 3, 'a loaded save begins with all its parts');
  });

  await part('run', async () => {
    const r = await render(196, [[0, 'gather', IDS, true], [6, 'run'], [185, 'cutMiddle']], 21), m = await measure(0, r.marks.cut), c = r.marks.cut; ok(m.peak < -3, 'no clipping', `peak ${f1(m.peak)} dB`); const a = await measure(6, 50), b = await measure(130, 180); ok(within(a.lufs, -29, -23) && within(b.lufs, -26, -20) && b.lufs - a.lufs < 5, 'swells only a little', `${f1(a.lufs)} at first, ${f1(b.lufs)} LUFS at the end`);
    const g = m.curve.slice(8, 178); ok(Math.min(...g) > -36, 'no hole in three minutes', `softest three seconds ${f1(Math.min(...g))}`); ok(IDS.every(id => r.notes.some(x => x.of === id && x.time > 100)), 'all twelve are there'); const before = await top(c - .3, c), after = await top(c + .01, c + 8); ok(before > -30 && after < -90, 'cut: silent within 10 ms, in the middle of a bar', `${f1(before)} dB before, ${f1(after)} dB after, at ${f1(c)} s`);
    for (const [k, s] of [0, 1, 2, 3, 4].entries()) { const q = await render(24 + k * 1.37, [[0, 'run'], [20 + k * 1.37, 'cut']], 30 + s), t = q.marks.cut, v = await top(t + .01, t + 4); if (v >= -90) ok(false, `cut at ${f1(t)} s`, f1(v)); } ok(true, 'cut at five other moments'); await render(196, [[0, 'gather', IDS, true], [6, 'run'], [185, 'cutMiddle']], 21); await keep('2-whole-piece-from-the-middle', c - 50, c + 2);
  });

  await part('day', async () => {
    const h = [[0, 9], [150, 11], [300, 13], [450, 16]], r = await render(600, h.map(([t, hour]) => [t, 'mood', { day: 2, hour }]), 7), m = await measure(), song = r.notes, starts = song.map(x => x.time).sort((a, b) => a - b), blocks = []; let s = starts[0], e = s; for (const x of [...song].sort((a, b) => a.time - b.time)) { if (x.time - e > 20) { blocks.push([s, e]); s = x.time; } e = Math.max(e, x.time + Math.min(x.len, 5)); } blocks.push([s, e]);
    const gaps = blocks.slice(1).map((b, i) => b[0] - blocks[i][1]); ok(within(m.lufs, -31, -26) && m.peak < -8, 'loudness', `${f1(m.lufs)} LUFS, peak ${f1(m.peak)} dB`); ok(blocks.length >= 3 && blocks.every(b => within(b[1] - b[0], 14, 64)), 'short stretches', blocks.map(b => `${b[0].toFixed(0)}–${b[1].toFixed(0)}`).join(', ')); ok(gaps.every(g => within(g, 50, 185)), 'then nothing', `${gaps.map(g => g.toFixed(0)).join(', ')} s; music for ${(blocks.reduce((q, b) => q + b[1] - b[0], 0) / 6).toFixed(0)} % of the time`);
    const back = await page.evaluate(() => bench.returns(4)); ok(back.best < .9, 'no four seconds come back', `closest likeness ${back.best.toFixed(2)} (${f1(back.at)} s and ${f1(back.again)} s, ${back.windows} windows)`); await keep('3-a-morning', Math.max(0, blocks[0][0] - 1), blocks[0][1] + 2);
    const quiet = []; for (let i = 0; i < m.curve.length; i++) if (!blocks.some(b => i > b[0] - 3 && i < b[1] + 6)) quiet.push(m.curve[i]); ok(Math.max(...quiet) < -70, 'silence is silence', `${f1(Math.max(...quiet))} LUFS`);
    for (const [name, mood, secs] of [['rain', { day: 4, hour: 17, weather: 'rain' }, 50], ['fog', { day: 5, hour: 10, weather: 'fog' }, 50], ['evening', { day: 8, hour: 19 }, 60], ['empty', { day: 10, hour: 14, empty: true }, 45], ['sunday', { day: 1, hour: 11, sunday: true }, 60]]) { await render(secs, [[0, 'mood', mood]], 5); const q = await measure(); ok(within(q.lufs, -32, -25) && q.peak < -8, name.padEnd(8), `${f1(q.lufs)} LUFS, peak ${f1(q.peak)} dB`); if (name === 'evening') await keep('5-an-evening', 2, Math.min(secs, Math.max(...(await page.evaluate(() => bench.curve())).map((v, i) => v > -55 ? i : 0)) + 2)); }
    const p = await render(40, [[0, 'mood', { day: 2, hour: 9 }], [12, 'phrase', 'ring']], 7), of = p.notes.filter(x => x.time > 14.6 && x.of !== 'ring' && x.of !== 'ground').length; ok(p.notes.some(x => x.of === 'ring') && of === 0, 'a phrase makes the day stop');
  });

  await part('title', async () => { const r = await render(300, [[0, 'title']], 2), m = await measure(); ok(within(m.lufs, -28, -22) && m.peak < -6, 'loudness', `${f1(m.lufs)} LUFS, peak ${f1(m.peak)} dB`); ok(new Set(r.notes.filter(x => x.of === 'nameplate').map(x => x.inst)).size === 3, 'three ways to play it in five minutes'); const back = await page.evaluate(() => bench.returns(4)); ok(back.best < .9, 'no four seconds come back', back.best.toFixed(2)); });
  await part('credits', async () => { const r = await render(222, [[0, 'credits']], 2), m = await measure(), end = Math.max(...r.notes.map(x => x.time)); ok(within(m.lufs, -28, -22) && m.peak < -3, 'loudness', `${f1(m.lufs)} LUFS, peak ${f1(m.peak)} dB`); ok(within(end, 150, 215), 'comes to an end', `last note at ${f1(end)} s`); ok(await top(220, 222) < -60, 'and is silent then', f1(await top(220, 222))); });
  await part('handling', async () => {
    const f = await render(30, [[0, 'run'], [15, 'fade', 4]], 3), t = f.marks.fade; ok(await top(t + 4.1, 30) < -90 && await top(t + .5, t + 1) > -40, 'fade', `${f1(await top(t + 1.9, t + 2.1))} dB half way`); const q = await render(30, [[0, 'run'], [12, 'quiet']], 3); ok(!q.notes.some(x => x.time > 16) && await top(27, 30) < -60, 'quiet lets it ring out'); const a = await render(24, [[0, 'run'], [10, 'cut'], [12, 'title']], 3); ok(a.notes.some(x => x.time > 12) && await top(13, 20) > -40, 'music after a cut');
    const lost = await page.evaluate(() => bench.lost()); ok(lost.ok, 'plays on when a file is missing', lost.text);
    const cue = await page.evaluate(() => bench.cue()); ok(cue.notes > 3 && cue.peak > .01 && cue.after < 1e-4, 'runs as a cue of the sound engine', `${cue.notes} notes, silent after the stop`);
    const size = fs.readdirSync(path.join(ROOT, 'assets/audio/music')).reduce((s, x) => s + fs.statSync(path.join(ROOT, 'assets/audio/music', x)).size, 0) / 1048576; ok(size < 3, 'all notes together', `${size.toFixed(2)} MB`);
  });
  const real = heardErrors.filter(e => !/no notes for|Failed to load resource/.test(e)); ok(!real.length, 'no console errors', real.slice(0, 3).join(' | ')); console.log(`\n${n - bad} of ${n} hold`); if (bad) throw new Error(`${bad} checks failed`);
};
