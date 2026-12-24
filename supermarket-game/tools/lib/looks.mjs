/** Takes the pictures of tools/bots/looks.ts, by which the look of the game is judged. */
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

/**
 * `parts`: some of PARTS; `only`: some of the views and strips, by the beginning of their names. All of it from one page. In
 * `folder`: every picture alone, sheet.png with the views, hours.png, strip-*.png.
 */
export async function takeLooks({ parts = PARTS, only = [], folder, width, height }, problems) {
  const { stageLooks, LEAD } = await importGame('tools/bots/looks.ts');
  const staged = stageLooks();
  const isWanted = ({ name }) => only.length === 0 || only.some((begin) => name.startsWith(begin));
  const sets = {
    views: parts.includes('views') ? staged.views.filter(isWanted) : [],
    hours: parts.includes('hours') ? staged.hours : [],
  };
  const strips = parts.includes('strips') ? staged.strips.filter(isWanted) : [];
  mkdirSync(folder, { recursive: true });
  await visit({ query: { test: 1, preset: 'slice', seed: 1 }, width, height }, problems, async (page) => {
    for (const [set, scenes] of Object.entries(sets)) {
      const pictures = [];
      for (const scene of scenes) {
        await showView(page, scene, LEAD / 10);
        await hideInterface(page, true);
        const image = await page.screenshot();
        writeFileSync(join(folder, `${scene.name}.png`), image);
        pictures.push({ image, label: `${scene.says}, ${clock(scene.hour)}` });
      }
      if (scenes.length > 0) writeFileSync(join(folder, set === 'views' ? 'sheet.png' : 'hours.png'), await joinPictures(page.context(), pictures, { width, height }, set === 'views' ? { columns: Math.min(scenes.length, 2) } : {}));
    }
    if (strips.length > 0) await page.setViewportSize(FRAME);
    await hideInterface(page, true);
    for (const strip of strips) {
      const frames = await takeStrip(page, strip.name.slice(6), strip, { frames: strip.pictures });
      writeFileSync(join(folder, `${strip.name}.png`), await joinPictures(page.context(), frames, FRAME, { columns: 4 }));
    }
  });
  return { count: sets.views.length + sets.hours.length, strips: strips.length };
}
