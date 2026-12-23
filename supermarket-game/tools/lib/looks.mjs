/** Takes the pictures of tools/bots/looks.ts for one look after the other, and puts them side by side. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { joinPictures } from './sheet.mjs';
import { importGame } from './sim.mjs';
import { takeStrip } from './strip.mjs';
import { clock, hideInterface, showView } from './views.mjs';
import { visit } from './visit.mjs';

/** So wide is one of the pictures in a strip. */
const FRAME = { width: 640, height: 360 };

export const PARTS = ['views', 'hours', 'strips'];

/** Before a page starts for a look that nobody has made. */
export async function checkLooks(ids) {
  const { looks } = await importGame('src/render/look/list.ts');
  const known = looks.map(({ id }) => id);
  for (const id of ids) if (!known.includes(id)) throw new Error(`There is no look ${id}, only ${known.join(', ')}`);
}

/**
 * `looks`: ids from src/render/look/list.ts. `parts`: some of PARTS; `only`: some of the views and strips, by the beginning of their names.
 * Every look has a page of its own, for as long as all of it takes: views, hours and strips begin with the same shops.
 * In `folder`/<look>: every picture alone, sheet.png with the views, hours.png, strip-*.png. With several looks, compare-*.png.
 */
export async function takeLooks({ looks, parts = PARTS, only = [], folder, width, height }, problems) {
  const { stageLooks, LEAD } = await importGame('tools/bots/looks.ts');
  const staged = stageLooks();
  const isWanted = ({ name }) => only.length === 0 || only.some((begin) => name.startsWith(begin));
  const sets = {
    views: parts.includes('views') ? staged.views.filter(isWanted) : [],
    hours: parts.includes('hours') ? staged.hours : [],
  };
  const strips = parts.includes('strips') ? staged.strips.filter(isWanted) : [];
  const taken = [];
  for (const look of looks) {
    const own = join(folder, look);
    mkdirSync(own, { recursive: true });
    const pictures = { views: [], hours: [] };
    await visit({ query: { test: 1, preset: 'slice', seed: 1, look }, width, height }, problems, async (page) => {
      for (const [set, scenes] of Object.entries(sets)) {
        for (const scene of scenes) {
          await showView(page, scene, LEAD / 10);
          await hideInterface(page, true);
          const image = await page.screenshot();
          writeFileSync(join(own, `${scene.name}.png`), image);
          pictures[set].push({ image, label: `${scene.says}, ${clock(scene.hour)}` });
        }
        if (scenes.length > 0) writeFileSync(join(own, set === 'views' ? 'sheet.png' : 'hours.png'), await joinPictures(page.context(), pictures[set], { width, height }, set === 'views' ? { columns: Math.min(scenes.length, 2) } : {}));
      }
      if (strips.length > 0) await page.setViewportSize(FRAME);
      await hideInterface(page, true);
      for (const strip of strips) {
        const frames = await takeStrip(page, strip.name.slice(6), strip, { frames: strip.pictures });
        writeFileSync(join(own, `${strip.name}.png`), await joinPictures(page.context(), frames, FRAME, { columns: 4 }));
      }
      taken.push({ look, pictures });
      if (look !== looks.at(-1) || taken.length < 2) return;
      // A row for each look; so many views beside each other that one can still see something.
      for (const [set, across] of [['views', 4], ['hours', 5]]) {
        const count = sets[set].length;
        const rows = Array.from({ length: Math.ceil(count / across) }, (_, i) => taken.flatMap(({ look: id, pictures: { [set]: all } }) => {
          const row = all.slice(i * across, (i + 1) * across).map(({ image, label }) => ({ image, label: `<b>${id}</b> · ${label}` }));
          return [...row, ...Array.from({ length: Math.min(across, count) - row.length }, () => null)];
        }));
        if (count > 0) writeFileSync(join(folder, `compare-${set}.png`), await joinPictures(page.context(), rows.flat(), { width, height }, { columns: Math.min(across, count), widest: 3200 }));
      }
    });
  }
  return { count: sets.views.length + sets.hours.length, strips: strips.length };
}
