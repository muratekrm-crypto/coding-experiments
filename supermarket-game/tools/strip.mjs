/**
 * Consecutive pictures of something that moves, on one sheet, to judge the movement:
 *
 *   node tools/strip.mjs                      every scene, twelve pictures each, to .shots/strips
 *   node tools/strip.mjs pour enter           only these
 *   node tools/strip.mjs pour --frames 24 --fps 30 --size 640x360
 *
 * With the hands, as the average bot does them on the first day:
 *   unpack, pour, price, open, refill, cash, card, sleep
 * People in the shop of the second week, from a tripod:
 *   enter, reach, queue, walk
 *
 * tools/shot.mjs --strip does the same for any stage, preset or camera. What a sheet cannot show: how it feels at sixty
 * pictures a second. Ends with 1 if the page complained.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { replay } from './lib/film.mjs';
import { ROOT } from './lib/paths.mjs';
import { joinPictures } from './lib/sheet.mjs';
import { importGame } from './lib/sim.mjs';
import { hideInterface } from './lib/views.mjs';
import { visit } from './lib/visit.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { frames: { type: 'string', default: '12' }, fps: { type: 'string', default: '10' }, size: { type: 'string', default: '480x270' } } });
/** Moments of the film. */
const HANDS = { unpack: 'unpack', pour: 'stock', price: 'price', open: 'open', refill: 'refill', cash: 'cash', card: 'card', sleep: 'sleep' };
const PEOPLE = {
  enter: { hour: 9, suits: 'enter' },
  reach: { hour: 9.5, suits: 'reach' },
  queue: { hour: 10, suits: 'paying', camera: { pos: [4.4, 1.6, -1.2], look: [6, 1, -3], fov: 55 } },
  walk: { hour: 11, suits: 'busy', camera: { pos: [6.6, 1.7, -0.6], look: [2.5, 0.9, -4], fov: 60 } },
};
const SCENES = [...Object.keys(HANDS), ...Object.keys(PEOPLE)];
const names = positionals.length > 0 ? positionals : SCENES;
for (const name of names) if (!SCENES.includes(name)) throw new Error(`There is no scene ${name}, only ${SCENES.join(', ')}`);

const [width, height] = values.size.split('x').map(Number);
const [frames, fps] = [Number(values.frames), Number(values.fps)];
const begin = performance.now();
const { film, shopAt } = await importGame('tools/bots/film.ts', 'tools/bots/scenes.ts');
const movie = names.some((name) => name in HANDS) ? film() : null;
const folder = join(ROOT, '.shots/strips');
mkdirSync(folder, { recursive: true });
const problems = [];

await visit({ query: { test: 1, preset: 'week2' }, width, height }, problems, async (page) => {
  await hideInterface(page, true);
  for (const name of names) {
    const moment = name in HANDS ? movie.moments.find((each) => each.name === HANDS[name]) : shopAt({ preset: 'week2', ...PEOPLE[name] });
    if (!moment) {
      problems.push(`${name}: the moment does not come`);
      continue;
    }
    await page.evaluate(async ([json, camera]) => {
      window.__sc.load(json);
      window.__sc.camera(camera);
      await window.__sc.settled();
    }, [moment.state, PEOPLE[name]?.camera ?? moment.camera ?? null]);
    const commands = movie && name in HANDS ? movie.commands.slice(moment.at, moment.at + 2000) : [];
    const start = JSON.parse(moment.state).tick;
    const pictures = [];
    // The bot acts ten times a second; pictures in between show how the page fills the gaps.
    const perTick = Math.max(1, Math.round(fps / 10));
    let done = 0;
    for (let i = 0; i < frames; i++) {
      pictures.push({ image: await page.screenshot(), label: `${name}, ${(i / (perTick * 10)).toFixed(2)} s` });
      if (perTick === 1 || i % perTick === perTick - 1) {
        const from = start + done;
        done++;
        const now = commands.filter(([tick]) => tick >= from && tick < from + 1);
        await replay(page, now, { until: from, fps: 0 });
      }
      await page.evaluate((time) => window.__sc.advance(time, { fps: 1 / time }), 1 / (perTick * 10));
    }
    const file = join(folder, `${name}.png`);
    writeFileSync(file, await joinPictures(page.context(), pictures, { width, height }));
    console.log(relative(process.cwd(), file));
  }
});
console.log(`${names.length} strip${names.length > 1 ? 's' : ''} (${((performance.now() - begin) / 1000).toFixed(0)} s)`);
if (problems.length > 0) {
  console.log([...new Set(problems)].map((line) => `- ${line}`).join('\n'));
  process.exitCode = 1;
}
