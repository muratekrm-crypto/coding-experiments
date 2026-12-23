#!/usr/bin/env node
/**
 * Contact sheets: many things in one picture, to judge them side by side.
 *   node tools/sheet.mjs things "c01.*"            each from every side, under a high and a low lamp
 *   node tools/sheet.mjs plates "c02.*"            plates under a high and a low lamp
 *   node tools/sheet.mjs people                    everybody in every mood
 *   node tools/sheet.mjs list ["pattern"]          only the ids
 * Options: --lamp high|low  --cell 320  --cols 8  --out file.png  --demo name  --fixture
 * It needs __huc.catalogue() and __huc.show() from the game (docs/engine/tools.md).
 */
import fs from 'node:fs';
import path from 'node:path';
import { open } from './play.mjs';
import { root } from './lib/files.mjs';
import { command, parse, Problem, started } from './lib/args.mjs';
import { crop, decode, encode } from './lib/png.mjs';

const KINDS = ['plates', 'things', 'people'], SIDES = ['front', 'back', 'left', 'right', 'tilt'], MAX = 12000;
const glob = p => new RegExp(`^${p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`);
const entry = e => typeof e === 'string' ? { id: e } : e;

/** What to show for one entry: [label, options] per cell. */
export function views(kind, e, lamps) {
  if (kind === 'plates') return lamps.map(lamp => [lamp, { lamp }]);
  if (kind === 'people') return (e.moods ?? ['calm']).flatMap(mood => lamps.map(lamp => [`${mood}, ${lamp}`, { mood, lamp }]));
  return lamps.flatMap(lamp => (e.sides ?? SIDES).map(side => [`${side}, ${lamp}`, { side, lamp }]));
}

export async function sheet(game, kind, pattern, { lamps = ['high', 'low'], cell = 320, cols = 8, out, log = () => {} }) {
  const all = ((await game.hook('catalogue'))[kind] ?? []).map(entry), some = all.filter(e => glob(pattern).test(e.id));
  if (!some.length) throw new Problem(`No ${kind} match "${pattern}".${all.length ? ` There are: ${all.map(e => e.id).slice(0, 40).join(', ')}` : ' The list is empty.'}`);
  const rows = [], n = some.reduce((s, e) => s + views(kind, e, lamps).length, 0); let i = 0;
  for (const e of some) {
    const cells = [];
    for (const [label, options] of views(kind, e, lamps)) {
      const box = await game.hook('show', kind, e.id, options); await game.settle(0); let png = await game.page.screenshot({ type: 'png' });
      if (Array.isArray(box)) { const s = game.scale, [x, y, w, h] = box, m = 12; png = encode(crop(decode(png), (x - m) * s, (y - m) * s, (w + 2 * m) * s, (h + 2 * m) * s)); }
      cells.push({ label, src: `data:image/png;base64,${png.toString('base64')}` }); if (++i % 20 === 0) log(`${i} of ${n}`);
    }
    rows.push({ id: e.id, cells });
  }
  return { count: n, files: await compose(game, rows, cell, cols, out) };
}

/** Lays the cells out in a page of the same browser and photographs it. A sheet that gets too high goes on in a second file. */
async function compose(game, rows, cell, cols, out) {
  const page = await game.page.context().newPage(), widest = Math.min(cols, Math.max(...rows.map(r => r.cells.length))); await page.setViewportSize({ width: widest * (cell + 8) + 24, height: 800 });
  await page.setContent(`<!DOCTYPE html><style>body{margin:12px;background:#2a2a2e;color:#e8e2d0;font:14px sans-serif}h2{font-size:17px;margin:14px 0 6px}section{break-inside:avoid}div{display:grid;grid-template-columns:repeat(${widest},${cell}px);gap:8px}figure{margin:0}img{display:block;width:${cell}px;height:${cell}px;object-fit:contain;background:#1b1b20}figcaption{padding:3px 0 6px;color:#b9b4a6}</style>`);
  await page.evaluate(async rs => { for (const r of rs) { const s = document.createElement('section'), h = document.createElement('h2'), d = document.createElement('div'); h.textContent = r.id; for (const c of r.cells) { const f = document.createElement('figure'), i = new Image(), t = document.createElement('figcaption'); i.src = c.src; t.textContent = c.label; f.append(i, t); d.append(f); } s.append(h, d); document.body.append(s); } await Promise.all([...document.images].map(i => i.decode())); }, rows);
  const ends = await page.evaluate(() => [...document.querySelectorAll('section')].map(s => s.getBoundingClientRect().bottom)), width = widest * (cell + 8) + 24, files = []; let from = 0;
  while (from < ends.at(-1)) {
    const to = Math.max(ends.filter(b => b > from && b - from <= MAX).at(-1) ?? 0, Math.min(ends.find(b => b > from), from + MAX)), file = files.length ? out.replace(/\.png$/, `-${files.length + 1}.png`) : out;
    await page.screenshot({ path: file, fullPage: true, clip: { x: 0, y: from, width, height: Math.ceil(to - from) + 12 } }); files.push(file); from = to + .01;
  }
  await page.close(); return files;
}

if (started(import.meta)) await command(async () => {
  const { words: [kind, pattern = '*'], opt } = parse(process.argv.slice(2), { lamp: 1, cell: 1, cols: 1, out: 1, demo: 1, fixture: 0, from: 1 }), t = performance.now();
  if (!KINDS.includes(kind) && kind !== 'list') throw new Problem('usage: node tools/sheet.mjs plates|things|people|list ["pattern"]');
  if (opt.lamp && !['high', 'low'].includes(opt.lamp)) throw new Problem('--lamp is high or low.');
  const num = (name, or) => { const v = Number(opt[name] ?? or); if (!(v >= 1)) throw new Problem(`--${name} needs a number.`); return v; }, cell = num('cell', 320), cols = num('cols', 8);
  const game = await open({ demo: opt.demo, fixture: opt.fixture, from: opt.from });
  try {
    if (!game.hooks.includes('catalogue') || !game.hooks.includes('show')) throw new Problem('The game does not offer __huc.catalogue() and __huc.show() yet. Try the tool with --fixture.');
    if (kind === 'list') { const c = await game.hook('catalogue'); for (const k of KINDS) for (const e of (c[k] ?? []).map(entry)) if (glob(pattern).test(e.id)) console.log(`${k}  ${e.id}${e.sides ? `  ${e.sides.join(' ')}` : ''}${e.moods ? `  ${e.moods.join(' ')}` : ''}`); return; }
    const out = path.resolve(opt.out ?? path.join(root, 'shots', `sheet-${kind}-${pattern.replace(/[^\w.-]+/g, '_').replace(/^_$/, 'all')}.png`)); fs.mkdirSync(path.dirname(out), { recursive: true });
    const r = await sheet(game, kind, pattern, { lamps: opt.lamp ? [opt.lamp] : undefined, cell, cols, out, log: console.log }), errors = await game.errors();
    for (const f of r.files) console.log(`picture: ${f}`); console.log(`${r.count} views, ${((performance.now() - t) / 1000).toFixed(1)} s`); for (const e of errors) console.log(`ERROR ${e}`); return errors.length ? 1 : 0;
  } finally { await game.close(); }
});
