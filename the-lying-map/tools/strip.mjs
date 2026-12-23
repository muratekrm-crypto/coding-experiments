// A strip of frames of the game on one sheet, to judge motion by.
import { strip } from './lib/browser.mjs';
import { cli } from './lib/cli.mjs';

const usage = `node tools/strip.mjs out.png [options]
  --file dist/index.html   the page to open (or --url http://...)
  --size 1280x720          size of the window
  --scale 1                device pixels to a CSS pixel
  --eval "game.open('x')"  run this in the page first; may be given more than once
  --wait 500               let so many real ms pass after --eval
  --before "game.act(a)"   start the thing to watch, once the clock stands still
  --frames 8  --ms 100     how many pictures, how far apart
  --columns 4  --thumb 640 layout; widest a picture may be
  --crop x,y,w,h           only this part, in CSS pixels`;

const text = { type: 'string' };
await cli(usage, { before: text, frames: text, ms: text, columns: text, thumb: text }, async ({ page }, o, out, crop) => {
  for (const c of o.eval) await page.evaluate(c);
  if (o.wait) await page.waitForTimeout(o.wait);
  await strip(page, { out, crop, before: o.before, frames: o.frames, ms: o.ms, columns: o.columns, thumb: o.thumb });
});
