/**
 * Takes a picture of the game:
 *
 *   node tools/shot.mjs --preset slice --plan
 *   node tools/shot.mjs --stage goods --size 1280x720 --out /tmp/goods.png
 *   node tools/shot.mjs --preset slice --run play.js --strip 8 --step 0.1
 *
 *   --preset <name>       situation from src/test/presets.ts; day1 unless given
 *   --stage <name>        review page from src/stages
 *   --plan [words]        the plan view for developers; words: plot, or names of its layers, joined by commas
 *   --seed <number>       1 unless given
 *   --hour <hour>         17.5 is half past five
 *   --look <name>         art treatment
 *   --player <x,z,h[,p]>  where the player stands; heading and pitch in degrees, 0 looks to the street, 180 into the shop
 *   --camera <x,y,z,x,y,z[,fov]>  free camera: from here, to there
 *   --run <file or code>  JavaScript for the page, before the picture: "await __sc.advance(60, { fps: 0 })"
 *   --advance <seconds>   lets time pass after that, with 30 pictures per second
 *   --strip <n> --step <seconds>  n pictures one after the other on one sheet, 0.1 s apart unless given
 *   --size <w>x<h>        960x540 unless given; --sharp <n> for n pixels per pixel
 *   --out <file>          .shots/<preset or stage>.png unless given
 *
 * Ends with 1 if the page reported a mistake.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { openGame } from './lib/browser.mjs';
import { ROOT } from './lib/paths.mjs';
import { joinPictures } from './lib/sheet.mjs';

const text = { type: 'string' };
const { values: options } = parseArgs({
  // --plan may stand alone.
  args: process.argv.slice(2).flatMap((word, i, all) => (word === '--plan' && (all[i + 1] ?? '--').startsWith('--') ? ['--plan', '1'] : [word])),
  options: {
    preset: text, stage: text, plan: text, seed: text, hour: text, look: text, player: text, camera: text, run: text, advance: text,
    strip: text, step: text, size: text, sharp: text, out: text,
  },
});

const { preset, stage, plan, seed = '1' } = options;
const [width, height] = (options.size ?? '960x540').split('x').map(Number);
const out = resolve(options.out ?? join(ROOT, '.shots', `${[stage ?? preset ?? 'day1', plan && 'plan'].filter(Boolean).join('-')}.png`));
const query = Object.fromEntries(Object.entries({ test: 1, preset, stage, plan, seed }).filter(([, value]) => value !== undefined));

const game = await openGame({ query, width, height, sharpness: Number(options.sharp ?? 1) });
try {
  const { page, problems } = game;
  const numbers = (list) => list.split(',').map(Number);
  await page.evaluate(
    async ({ hour, look, player, camera, code, advance }) => {
      const api = window.__sc;
      if (hour !== undefined) api.hour(hour);
      if (look) await api.look(look);
      if (player) api.player.place(player[0], player[1], (player[2] * Math.PI) / 180, ((player[3] ?? 0) * Math.PI) / 180);
      if (camera) api.camera({ pos: camera.slice(0, 3), look: camera.slice(3, 6), fov: camera[6] });
      if (code) await new Function(`return (async () => { ${code}\n })()`)();
      await api.advance(advance);
    },
    {
      hour: options.hour && Number(options.hour),
      look: options.look,
      player: options.player && numbers(options.player),
      camera: options.camera && numbers(options.camera),
      code: options.run && (existsSync(options.run) ? readFileSync(options.run, 'utf8') : options.run),
      advance: Number(options.advance ?? 0),
    },
  );

  let picture = await page.screenshot();
  if (options.strip) {
    const step = Number(options.step ?? 0.1);
    const pictures = [picture];
    while (pictures.length < Number(options.strip)) {
      await page.evaluate((seconds) => window.__sc.advance(seconds, { fps: Math.max(30, 1 / seconds) }), step);
      pictures.push(await page.screenshot());
    }
    picture = await joinPictures(page.context(), pictures.map((image, i) => ({ image, label: `${(i * step).toFixed(2)} s` })), { width, height });
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, picture);
  console.log(out);

  problems.push(...(await page.evaluate(() => window.__sc.errors())).filter((mistake) => !problems.includes(mistake)));
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
  }
} finally {
  await game.close();
}
