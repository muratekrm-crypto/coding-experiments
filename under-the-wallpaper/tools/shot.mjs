/**
 * Takes a picture of the game:
 *
 *   node tools/shot.mjs --scene wall
 *   node tools/shot.mjs --stage papers --size 1280x720 --out /tmp/papers.png
 *   node tools/shot.mjs --scene child-half --run gesture.js --strip 12 --step 0.05
 *
 *   --scene <id>          situation from src/test/scenes; `wall` unless given
 *   --stage <id>          review page from src/stages
 *   --room <id> --layer <id> --light <0..1>   jump there, walls down to that layer, light of that part of the day
 *   --player <x,y,h[,p]>  where the player stands, plan metres (y north); heading and pitch in degrees, 0 looks north, 90 east
 *   --camera <x,y,z,x,y,z[,fov]>  free camera in world metres (y up): from here, to there
 *   --run <file or code>  JavaScript for the page, before the picture: "await __utw.advance(2, { fps: 0 })"
 *   --advance <seconds>   lets time pass after that, with 30 pictures per second
 *   --strip <n> --step <seconds>  n pictures one after the other on one sheet, 0.1 s apart unless given
 *   --query <a=b&c=d>     more words for the address
 *   --size <w>x<h>        960x540 unless given; --sharp <n> for n pixels per pixel
 *   --out <file>          .shots/<scene or stage>.png unless given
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
  options: {
    scene: text, stage: text, room: text, layer: text, light: text, player: text, camera: text, run: text, advance: text, query: text,
    strip: text, step: text, size: text, sharp: text, out: text,
  },
});

const { stage } = options;
const scene = options.scene ?? (stage ? undefined : 'wall');
const [width, height] = (options.size ?? '960x540').split('x').map(Number);
const out = resolve(options.out ?? join(ROOT, '.shots', `${[stage ?? scene, options.room, options.layer].filter(Boolean).join('-')}.png`));
const extra = Object.fromEntries(new URLSearchParams(options.query ?? ''));
const query = Object.fromEntries(Object.entries({ test: 1, scene, stage, ...extra }).filter(([, value]) => value !== undefined));

const game = await openGame({ query, width, height, sharpness: Number(options.sharp ?? 1) });
try {
  const { page, problems } = game;
  const numbers = (list) => list.split(',').map(Number);
  await page.evaluate(
    async ({ room, layer, light, player, camera, code, advance }) => {
      const api = window.__utw;
      if (room) await api.room(room, { layer, light });
      if (player) api.player.place(player[0], player[1], (player[2] * Math.PI) / 180, ((player[3] ?? 0) * Math.PI) / 180);
      if (camera) api.camera({ pos: camera.slice(0, 3), look: camera.slice(3, 6), fov: camera[6] });
      if (code) await new Function(`return (async () => { ${code}\n })()`)();
      await api.advance(advance);
    },
    {
      room: options.room,
      layer: options.layer,
      light: options.light === undefined ? undefined : Number(options.light),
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
      await page.evaluate((seconds) => window.__utw.advance(seconds, { fps: 0 }), step);
      pictures.push(await page.screenshot());
    }
    picture = await joinPictures(page.context(), pictures.map((image, i) => ({ image, label: `${(i * step).toFixed(2)} s` })), { width, height });
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, picture);
  console.log(out);

  problems.push(...(await page.evaluate(() => window.__utw.errors())).filter((mistake) => !problems.includes(mistake)));
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
  }
} finally {
  await game.close();
}
