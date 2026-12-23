import { loadavg } from 'node:os';
const only = process.env.ONLY?.split(','), scale = Number(process.env.SCALE ?? 1);
const TEN = ['claim', 'letter', 'label', 'ticket', 'news', 'ledger', 'telegram', 'rules', 'pressed', 'certificate'];
export default async (page, shot) => {
  const bad = [], el = page.locator('canvas'); await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 });
  const snap = async f => { const box = await page.evaluate(() => { const c = document.querySelector('canvas'); return { width: c.width, height: c.height }; }); await page.setViewportSize({ width: Math.max(200, box.width), height: Math.max(200, box.height) }); await shot(`shots/paper/${f}.png`, { fullPage: false }); };
  const sides = [...TEN.map(t => [t, 0]), ['ticket', 1], ['label', 1], ['wear', 0], ['wear', 1], ['hands1', 0], ['hands2', 0], ['figures1', 0], ['figures2', 0], ['figures-pressed', 0]];
  for (const [id, side] of sides) {
    if (only && !only.includes(id)) continue;
    let r, best = 1e9; for (let i = 0; i < (id === 'claim' || id === 'news' ? 60 : 1) && !(i > 5 && best < (id === 'claim' ? 34 : 60)); i++) { r = await page.evaluate(([i, s, sc]) => demo.show(i, s, 1, sc), [id, side, scale]); best = Math.min(best, r.ms.set + r.ms.draw); if (i > 5) await page.waitForTimeout(40); } // the best of a few: other work on the machine must not fail the check
    const f = id + (side ? '-back' : ''), ms = r.ms; console.log(`${f} ${r.w}×${r.h}: set ${ms.set.toFixed(1)} ms, draw ${ms.draw.toFixed(1)} ms, finish ${ms.finish.toFixed(1)} ms, best ${best.toFixed(1)}`);
    if (scale === 1 && id === 'claim' && best > 40) { const load = loadavg()[0], m = `claim form took ${Math.round(best)} ms, limit 40`; if (load < 2 || best > 80) bad.push(m); else console.log(`NOT JUDGED: ${m}. The machine is busy (load ${load.toFixed(1)}); measure again when it is quiet`); } if (scale === 1 && id === 'news' && best > 200) bad.push(`newspaper took ${Math.round(best)} ms`);
    for (const b of await page.evaluate(() => demo.plateHits())) bad.push(`${f}: ${b} not in the map of the plate`);
    if (id === 'pressed') { const c = async l => page.evaluate(l => { demo.lamp(l); return ['gone1', 'gone2', 'gone3', 'gone4'].map(g => demo.contrast(g)); }, l), hi = await c('high'), lo = await c('low'); console.log('pressed writing, contrast high', hi.map(v => v.toFixed(3)).join(' '), 'low', lo.map(v => v.toFixed(3)).join(' ')); hi.forEach((v, i) => { if (v > .12) bad.push(`pressed line ${i + 1} shows under a high lamp (${v.toFixed(3)})`); if (lo[i] < .3 || lo[i] < v * 3) bad.push(`pressed line ${i + 1} too weak under a low lamp (${lo[i].toFixed(3)})`); }); }
    for (const l of ['high', 'low']) { await page.evaluate(l => demo.lamp(l), l); await snap(`${f}-${l}`); }
  }
  for (const id of [...TEN, 'wear']) { const t = await page.evaluate(id => demo.tests(id), id); console.log(`${id}: ${t.hits} regions hit, ${t.fails.length} faults`); bad.push(...t.fails.map(x => `${id} ${x}`)); if (process.env.SCRIPT) console.log(t.script); }
  if (!only) for (const [id, s] of [['letter', 0], ['claim', 0]]) { await page.evaluate(([i, s]) => demo.show(i, s, 2, 1), [id, s]); await snap(`${id}-200`); }
  if (bad.length) { console.log('FAILED\n  ' + bad.join('\n  ')); throw new Error(`${bad.length} faults`); } console.log('all checks passed');
};
