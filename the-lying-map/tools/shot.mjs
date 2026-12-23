// One picture of the game.
import { shot } from './lib/browser.mjs';
import { cli } from './lib/cli.mjs';

const usage = `node tools/shot.mjs out.png [options]
  --file dist/index.html   the page to open (or --url http://...)
  --size 1280x720          size of the window
  --scale 1                device pixels to a CSS pixel
  --eval "game.open('x')"  run this in the page first; may be given more than once
  --step 500               stop the game's clock before --eval and move it on by so many ms after
  --wait 500               let so many real ms pass after --eval
  --crop x,y,w,h           only this part, in CSS pixels`;

await cli(usage, { step: { type: 'string' } }, async ({ page }, { eval: code, step, wait }, out, crop) => {
  if (step !== undefined) await page.evaluate('game.freeze()');
  for (const c of code) await page.evaluate(c);
  if (step !== undefined) await page.evaluate(`game.step(${step})`);
  if (wait) await page.waitForTimeout(wait);
  await shot(page, out, crop);
});
