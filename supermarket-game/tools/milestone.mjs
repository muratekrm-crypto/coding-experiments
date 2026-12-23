/**
 * The same pictures at every milestone, on one page:
 *
 *   node tools/milestone.mjs                          all of them, 1280 × 720, to .shots/milestone/index.html
 *   node tools/milestone.mjs --only door_morning,face --size 640x360
 *   node tools/milestone.mjs --reference <folder>     with the reference pictures beside them, in the order of their names
 *   node tools/milestone.mjs --look enamel            in another look (src/render/look/list.ts), to .shots/milestone-enamel
 *   node tools/milestone.mjs --set looks              what the looks are compared by, 1600 × 900, to .shots/looks/base
 *   node tools/milestone.mjs --set looks --look base,enamel,print --size 960x540
 *   node tools/milestone.mjs --set looks --look enamel --only 1,3,strip-pour     two of the views, one strip
 *
 * Shop from the door in the morning and in the evening, an aisle, a shelf from 1 m, a face from 1.5 m, the till from
 * both sides, the street, the shop from across it, the first morning, the full shop, and every page of the interface.
 * The shop is that of the second week, kept by the average bot, so it changes only when the game does. The pictures of
 * the last time stay in .shots/milestone/before and stand beside the new ones; --keep leaves them as they are.
 *
 * `--set looks` (docs/briefs/looks.md, "The same pictures for all three"; staged in tools/bots/looks.ts): eight views and
 * sheet.png with all of them, hours.png with the first at 7, 9, 13, 17 and 21 o'clock, and three strips. Everybody stands
 * and holds the same in every look. All from one page for each look; several looks also give compare-views.png and
 * compare-hours.png with a row for each. `--part views`, `hours` or `strips` takes only these.
 *
 * Judges nothing but messages of the page: finish, detail and light are for eyes. Ends with 1 if the page complained.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { checkLooks, PARTS, takeLooks } from './lib/looks.mjs';
import { ROOT } from './lib/paths.mjs';
import { clock, makeViews, showView, viewNames } from './lib/views.mjs';
import { visit } from './lib/visit.mjs';

const { values } = parseArgs({
  options: {
    only: { type: 'string' }, size: { type: 'string' }, reference: { type: 'string' }, out: { type: 'string' }, keep: { type: 'boolean', default: false },
    look: { type: 'string' }, set: { type: 'string', default: 'milestone' }, part: { type: 'string', default: PARTS.join(',') },
  },
});
if (!['milestone', 'looks'].includes(values.set)) throw new Error(`There is no set ${values.set}, only milestone and looks`);
if (values.set === 'looks') {
  await compareLooks();
  process.exit();
}
if (values.look) await checkLooks([values.look]);
const PAGES = ['order', 'settings', 'daysheet', 'parts', 'papers', 'signs', 'hud', 'hud_night'];
const size = values.size ?? '1280x720';
const [width, height] = size.split('x').map(Number);
const wanted = values.only?.split(',') ?? [...viewNames, ...PAGES.map((page) => `page_${page}`)];
const folder = resolve(ROOT, values.out ?? `.shots/milestone${values.look ? `-${values.look}` : ''}`);
const before = join(folder, 'before');
const begin = performance.now();

mkdirSync(folder, { recursive: true });
if (!values.keep) {
  // Only pictures that are taken anew push the old ones aside.
  mkdirSync(before, { recursive: true });
  for (const name of wanted) if (existsSync(join(folder, `${name}.png`))) renameSync(join(folder, `${name}.png`), join(before, `${name}.png`));
}

const problems = [];
const labels = {};
async function take(query, work) {
  return visit({ query: { test: 1, ...query, ...(values.look && { look: values.look }) }, width, height }, problems, work);
}

const views = await makeViews(wanted.filter((name) => !name.startsWith('page_')));
const pages = wanted.filter((name) => name.startsWith('page_')).map((name) => name.slice(5));
await Promise.all([
  views.length > 0 && take({ preset: 'week2' }, async (page) => {
    for (const view of views) {
      await showView(page, view);
      await page.screenshot({ path: join(folder, `${view.name}.png`) });
      labels[view.name] = `${view.says}, ${clock(view.hour)}, ${view.people} people`;
    }
  }),
  pages.length > 0 && take({ stage: 'interface' }, async (page) => {
    for (const name of pages) {
      await page.evaluate(async (id) => {
        window.__sc.page(id);
        // The day sheet takes some seconds to come out of the till.
        await window.__sc.advance(8, { fps: 10 });
      }, name);
      await page.screenshot({ path: join(folder, `page_${name}.png`) });
      labels[`page_${name}`] = `interface: ${name}`;
    }
  }),
]);

const references = values.reference ? readdirSync(values.reference).filter((name) => /\.(png|jpe?g|webp)$/i.test(name)).toSorted() : [];
if (references.length > 0) {
  mkdirSync(join(folder, 'reference'), { recursive: true });
  for (const name of references) copyFileSync(join(values.reference, name), join(folder, 'reference', name));
} else rmSync(join(folder, 'reference'), { recursive: true, force: true });

const figure = (file, words) => (existsSync(join(folder, file)) ? `<figure><a href="${encodeURI(file)}"><img src="${encodeURI(file)}" loading="lazy"></a><figcaption>${words}</figcaption></figure>` : '');
const shown = new Set(readdirSync(folder).filter((name) => name.endsWith('.png')).map((name) => name.slice(0, -4)));
const order = [...viewNames, ...PAGES.map((page) => `page_${page}`)].filter((name) => shown.has(name));
writeFileSync(join(folder, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><title>Milestone pictures</title>
<style>body{margin:24px;background:#25211d;color:#fbf6ea;font:15px/1.5 Arial,sans-serif}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(460px,1fr));gap:12px;margin:0 0 28px}h2{font-size:17px;margin:0 0 8px}figure{margin:0}img{display:block;width:100%}figcaption{color:#c9bfae}</style>
<h1>Milestone pictures</h1><p>${new Date().toISOString().slice(0, 16).replace('T', ' ')} · ${size}${values.look ? ` · ${values.look}` : ''}</p>
${order.map((name) => `<h2>${labels[name] ?? name}</h2><section>${figure(`${name}.png`, 'now')}${figure(`before/${name}.png`, 'the time before')}</section>`).join('\n')}
${references.length > 0 ? `<h2>Reference</h2><section>${references.map((name) => figure(`reference/${name}`, name)).join('')}</section>` : ''}</html>`);

console.log(`${relative(process.cwd(), join(folder, 'index.html'))}: ${wanted.length} pictures (${((performance.now() - begin) / 1000).toFixed(0)} s)`);
const all = [...new Set(problems)];
if (all.length > 0) {
  console.log(all.map((line) => `- ${line}`).join('\n'));
  process.exitCode = 1;
}

async function compareLooks() {
  const start = performance.now();
  const [wide, high] = (values.size ?? '1600x900').split('x').map(Number);
  const target = resolve(ROOT, values.out ?? '.shots/looks');
  const looks = (values.look ?? 'base').split(',');
  await checkLooks(looks);
  // Whoever names some of them wants only those, and the hours have no names.
  const parts = values.part.split(',').filter((part) => !values.only || part !== 'hours');
  for (const part of parts) if (!PARTS.includes(part)) throw new Error(`There is no part ${part}, only ${PARTS.join(', ')}`);
  const wrong = [];
  const { count, strips } = await takeLooks({ looks, parts, only: values.only?.split(','), folder: target, width: wide, height: high }, wrong);
  if (count + strips === 0) throw new Error(`Nothing is called ${values.only}`);
  console.log(`${relative(process.cwd(), target)}/{${looks.join(',')}}: ${count} pictures and ${strips} strips of each look (${((performance.now() - start) / 1000).toFixed(0)} s)`);
  const lines = [...new Set(wrong)];
  if (lines.length > 0) console.log(lines.map((line) => `- ${line}`).join('\n'));
  process.exitCode = lines.length > 0 ? 1 : 0;
}
