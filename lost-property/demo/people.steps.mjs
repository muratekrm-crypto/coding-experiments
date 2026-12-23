/**
 * node tools/demo.mjs people --do demo/people.steps.mjs
 * Contact sheets of everybody in shots/people/, and the checks of docs/engine/people.md.
 * ONLY=nora for one person, PART=moods,seams for some of the parts: moods lamps patches regions seams silhouettes small studies double times inks
 */
import { loadavg } from 'node:os'; import fs from 'node:fs'; import path from 'node:path';
const only = process.env.ONLY?.split(','), part = process.env.PART?.split(','), does = p => !part || part.includes(p), dir = path.resolve(import.meta.dirname, '../shots/people');
const LIMIT = 200, SEAM = { mean: 1, worst: 20, grain: 9 };
export default async page => {
  fs.mkdirSync(dir, { recursive: true }); let dull = 0; const bad = [], call = (name, ...a) => page.evaluate(([n, a]) => __huc.people[n](...a), [name, a]);
  const save = async (name, { red = true } = {}) => {
    const url = await page.evaluate(() => document.querySelector('#sheet').toDataURL('image/png')), f = path.join(dir, name + '.png'); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log('picture:', f);
    if (red) { const r = await call('red'); dull = Math.max(dull, r.dull); if (r.n > 12) bad.push(`${name}: ${r.n} px of red, the first at ${r.at}`); }
  };
  const people = (await call('list')).filter(p => !only || only.includes(p.id));

  if (does('times')) for (const p of people) {
    const t = await call('times', p.id), rows = Object.entries(t); console.log(`${p.id}: ${rows.map(([n, v]) => `${n.slice(p.id.length + 1)} ${Math.round(v.best)}${v.first > v.best * 1.6 ? ` (first ${Math.round(v.first)})` : ''}`).join(', ')} ms`);
    for (const [n, v] of rows) if (v.best > LIMIT) { const load = loadavg()[0], m = `${n} takes ${Math.round(v.best)} ms, limit ${LIMIT}`; if (load < 3 || v.best > LIMIT * 2) bad.push(m); else console.log(`NOT JUDGED: ${m}. The machine is busy (load ${load.toFixed(1)})`); }
  }
  for (const p of people) {
    const c = (o = {}) => ({ id: p.id, ...o });
    if (does('moods')) { await call('sheet', p.moods.map(mood => c({ mood })), { cols: Math.ceil(p.moods.length / 2) }); await save(`${p.id}-moods`); }
    if (does('lamps')) { for (const lamp of ['high', 'low']) { await call('sheet', p.moods.map(mood => c({ mood, lamp })), { cols: Math.ceil(p.moods.length / 2) }); await save(`${p.id}-${lamp}`); } await call('sheet', [c({ lamp: 'left' }), c({ lamp: 'right' })]); await save(`${p.id}-sides`); }
    if (does('patches')) { const face = [745, -6, 320, 340], n = i => [...Array(i).keys()]; await call('sheet', [c(), ...n(p.blink).map(blink => c({ blink })), ...n(p.speech).map(say => c({ say })), ...n(p.speech).map(say => c({ say, mood: 'speak', lamp: 'low' }))], { cols: 3, from: face }); await save(`${p.id}-patches`); }
    if (does('regions')) {
      const seen = {}; for (const mood of p.moods) { const r = await call('regions', p.id, mood, mood === 'rest'); if (mood === 'rest') await save(`${p.id}-regions`, { red: false }); for (const [n, v] of Object.entries(r)) { if (!n && v.n > 4) bad.push(`${p.id} ${mood}: ${v.n} places without a name, about ${Math.round(v.x)},${Math.round(v.y)}`); else if (n && !p.regions.includes(n)) bad.push(`${p.id}: region ${n} is not in the list`); (seen[n] ??= []).push(mood); }
        const y = n => r[n]?.y ?? NaN, order = ['hat', 'brow', 'eyes', 'nose', 'mouth'].filter(n => r[n]); for (let i = 1; i < order.length; i++) if (!(y(order[i - 1]) < y(order[i]))) bad.push(`${p.id} ${mood}: ${order[i - 1]} is not above ${order[i]}`); if (r['right-hand'] && r['left-hand'] && r['right-hand'].x > r['left-hand'].x) bad.push(`${p.id} ${mood}: the hands are named the wrong way round`); }
      for (const n of p.regions) if (!seen[n]) bad.push(`${p.id}: ${n} is never met`); console.log(`${p.id}: ${Object.keys(seen).filter(Boolean).length} of ${p.regions.length} regions met`);
    }
    if (does('seams')) { let worst = { mean: -1, worst: 0 }, grain = 0; for (const [mood, lamp] of [...p.moods.map(m => [m, 'home']), ['rest', 'low'], ['rest', 'left']]) for (const s of await call('seams', p.id, mood, lamp)) { if (s.mean > worst.mean) worst = s; grain = Math.max(grain, s.grain); if (!(s.mean <= SEAM.mean && s.worst <= SEAM.worst && s.grain <= SEAM.grain)) bad.push(`${s.what}: seam, mean ${s.mean.toFixed(1)}, worst ${s.worst.toFixed(0)} at ${s.at}, grain ${s.grain.toFixed(1)}`); } console.log(`${p.id}: the plainest seam is ${worst.what}, mean ${worst.mean.toFixed(1)}, worst ${worst.worst.toFixed(0)} of 255; the grain alone makes up to ${grain.toFixed(1)}`); }
    if (does('double')) { await page.evaluate(() => { const b = document.body.style; b.width = '3840px'; b.height = '2160px'; }); await page.setViewportSize({ width: 3840, height: 2160 }); await page.waitForTimeout(200); await call('sheet', [c({ mood: p.moods.includes('indoors') ? 'indoors' : 'rest' })], { scale: 2 }); await save(`${p.id}-double`); await page.evaluate(() => { const b = document.body.style; b.width = ''; b.height = '100vh'; }); await page.setViewportSize({ width: 1920, height: 1080 }); await page.waitForTimeout(200); }
  }
  if (does('silhouettes')) { await call('silhouettes', .5); await save('silhouettes', { red: false }); }
  if (does('small')) { const all = people.flatMap(p => p.moods.map(mood => ({ id: p.id, mood }))); await call('sheet', all, { cols: Math.max(...people.map(p => p.moods.length)), scale: 200 / 520, from: [605, -10, 600, 520] }); await save('all-small'); }
  if (does('studies')) { await call('studies'); await save('studies'); await call('hands'); await save('hands'); }
  if (does('inks')) for (const p of people) bad.push(...(await call('inks', p.id)).map(t => `red ink: ${t}`));
  console.log(`nearly grey px with the hue of red, where thin black meets skin: at most ${(dull * 100).toFixed(2)} % of a sheet`);
  const errors = await page.evaluate(() => __huc.errors); bad.push(...errors.map(e => 'error: ' + e));
  if (bad.length) { console.log('FAILED\n  ' + bad.join('\n  ')); throw new Error(`${bad.length} faults`); } console.log('all checks passed');
};
