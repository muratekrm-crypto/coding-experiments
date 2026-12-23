/** Takes pictures of a page of the game. `node tools/shot.mjs --help` */
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { list, number, pageOptions, readArgs, UsageError, vector } from './lib/args.mjs';
import { describeLook } from './lib/look.mjs';
import { main, openPage } from './lib/page.mjs';
import { contactSheet } from './lib/sheet.mjs';

const USAGE = `node tools/shot.mjs [options]     pictures of a page, all in one browser session

What to open
  --page <file>        index.html (default) or any bench/<name>.html
  --query <text>       parameters for the page: "scene=a&seed=3"
  --dist <folder>      a finished build instead of the sources

What to see. Every camera is taken in every light.
  --cam <a,b>          named cameras
  --at x,y,z --to x,y,z [--fov 40]      a free camera
  --light <a,b>        named lights
  --quality <level>    low, medium or high
  --size 1280x720      --scale 2 for more device pixels

What happens before
  --send <json>        a command for the game, or a list of them; @file.json reads a file
  --do <javascript>    runs in the page; "gan" is window.__gan. Repeat it for several
  --after <seconds>    lets the game live this long first

What comes out
  --out <folder>       default shots/latest
  --strip <n>          n frames in a row instead of one
  --dt <seconds>       time between frames of a strip, default 1/12
  --sheet              also all pictures on one contact sheet
  --cols <n>           its columns

  --full  --lock grant|refuse  --timeout <seconds>      see docs/testing.md`;

const FRAME = 1 / 60;

function readCommands(text) {
  const json = text.startsWith('@') ? readFileSync(text.slice(1), 'utf8') : text;
  try {
    return [JSON.parse(json)].flat();
  } catch (error) {
    throw new UsageError(`--send needs JSON: ${error.message}`);
  }
}

/** The cameras to use as [label, argument for `cam`], or one entry without an argument. */
function readCameras(values) {
  const cameras = list(values.cam ?? '').map((name) => [name, name]);
  if ((values.at === undefined) !== (values.to === undefined)) throw new UsageError('--at and --to belong together');
  if (values.at !== undefined) {
    const free = { p: vector(values.at, 'at'), t: vector(values.to, 'to'), fov: number(values.fov ?? '40', 'fov', { min: 1 }) };
    cameras.push(['free', free]);
  } else if (values.fov !== undefined) throw new UsageError('--fov needs --at and --to; a named camera has its own');
  return cameras.length > 0 ? cameras : [[null, null]];
}

await main(USAGE, async () => {
  const { values, positionals } = readArgs({
    cam: { type: 'string' }, at: { type: 'string' }, to: { type: 'string' }, fov: { type: 'string' },
    light: { type: 'string' }, quality: { type: 'string' }, out: { type: 'string' },
    strip: { type: 'string' }, dt: { type: 'string' }, sheet: { type: 'boolean' }, cols: { type: 'string' },
    send: { type: 'string', multiple: true }, do: { type: 'string', multiple: true }, after: { type: 'string' },
  });
  if (positionals.length > 0) throw new UsageError(`Don't know what to do with "${positionals.join(' ')}"`);
  const options = pageOptions(values);
  const cameras = readCameras(values);
  const lights = list(values.light ?? '');
  const frames = number(values.strip ?? '1', 'strip', { min: 1, whole: true });
  const dt = number(values.dt ?? String(1 / 12), 'dt', { min: 0 });
  const after = number(values.after ?? '0', 'after', { min: 0 });
  const columns = values.cols === undefined ? undefined : number(values.cols, 'cols', { min: 1, whole: true });
  const commands = (values.send ?? []).flatMap(readCommands);
  const out = values.out ?? 'shots/latest';

  const session = await openPage(options, 'shot');
  // A page made of paper has no renderer, and pictures of it are welcome all the same.
  const look = () => session.gan('look').then(describeLook, (error) => {
    if (error.message.includes('nothing on this page provides it')) return '(this page provides no counters)';
    throw error;
  });
  const draw = () => session.gan('step', 0);
  const pass = async (seconds) => {
    // In pieces of a frame at most, because physics and people expect small steps.
    const pieces = Math.max(1, Math.ceil(seconds / FRAME - 1e-6));
    await session.setDrawing(false);
    await session.gan('step', seconds / pieces, pieces);
    await session.setDrawing(true);
  };
  if (values.quality !== undefined) await session.gan('quality', values.quality);
  await draw();
  for (const command of commands) await session.gan('send', command);
  for (const code of values.do ?? []) await session.run(code);
  if (after > 0) await pass(after);

  mkdirSync(out, { recursive: true });
  const views = cameras.flatMap(([label, where]) => (lights.length > 0 ? lights : [null]).map((light) => ({ label, where, light, taken: [] })));
  const several = views.length > 1;
  for (let frame = 0; frame < frames; frame++) {
    if (frame > 0) await pass(dt);
    // All views of a frame show the same moment: moving the camera takes no time.
    for (const { label, where, light, taken } of views) {
      if (light !== null && (several || frame === 0)) await session.gan('light', light);
      if (where !== null && (several || frame === 0)) await session.gan('cam', where);
      await draw();
      const view = [label, light].filter((part) => part !== null).join('-');
      const name = [view, frames > 1 ? String(frame).padStart(3, '0') : ''].filter(Boolean).join('-') || 'page';
      const file = join(out, `${name}.png`);
      await session.picture(file);
      const time = await session.gan('time');
      taken.push({ file, label: [view, frames > 1 ? `#${frame}  ${time.toFixed(3)} s` : ''].filter(Boolean).join('  ') || options.page });
      console.log(`${file}  ${await look()}`);
    }
  }
  await session.close();

  if (values.sheet) {
    const sheet = join(out, 'sheet.png');
    const pixels = options.size.map((side) => Math.round(side * options.scale));
    // One row per camera when there are several lights, otherwise as square as possible.
    const natural = frames === 1 && cameras.length > 1 && lights.length > 1 ? lights.length : undefined;
    await contactSheet(views.flatMap(({ taken }) => taken), { out: sheet, size: pixels, columns: columns ?? natural });
    console.log(sheet);
  }
  return session;
});
