// The look's costs and settings (docs/SPEC.md, "Look.", "Lighting and rendering" and the comfort options;
// M6-17). Low draws straight to the screen, as before the art pass: no half-float target, no bloom, no
// full-screen pass. Medium, High and the test preset draw the world into a half-float target and add the
// bloom and the tone curve in passes of their own. The bloom setting turns the bloom up and down (and the
// glow drawn round the lamps on every preset); the brightness setting lifts or lowers the whole picture on
// every preset. Both are measured on the picture itself, looking up at the pendant lamps.

import type { Page } from '@playwright/test';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';
import { decodePng } from '../../tools/png.ts';
import { expect, test } from './fixtures.ts';

interface Drawn {
  calls: number;
  postPasses: number;
  postFrames: number;
  postBytes: number;
}

/** On the Pass's pad, looking up at the pendants and the ceiling's light strips. */
const UP_AT_THE_LAMPS = `h.overlay('none');
  h.command({ t: 'tool', tool: 0 });
  h.teleport(${0.4 / R_MAJOR}, ${1.6 / R_TUBE});
  h.look(${Math.PI / 2}, 0.5);
  h.draw();`;

async function open(page: Page, preset: string): Promise<void> {
  await page.goto(`./?test=1&fresh&preset=${preset}`);
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate((stage) => {
    const h = window.__hts!;
    h.freeze(true);
    new Function('h', stage)(h);
  }, UP_AT_THE_LAMPS);
}

const drawn = (page: Page): Promise<Drawn> => page.evaluate(() => window.__hts!.render() as unknown as Drawn);

/** Mean brightness (0..255) of the picture above the hand and below the counter, with a setting changed. */
async function meanWith(page: Page, patch: Record<string, number>): Promise<number> {
  await page.evaluate((p) => {
    const h = window.__hts!;
    h.settings(p);
    h.draw();
  }, patch);
  const img = decodePng(await page.screenshot({ type: 'png', clip: { x: 0, y: 120, width: 1280, height: 480 } }));
  let sum = 0;
  for (let i = 0; i < img.rgba.length; i += 4) sum += 0.2126 * img.rgba[i] + 0.7152 * img.rgba[i + 1] + 0.0722 * img.rgba[i + 2];
  return sum / (img.width * img.height);
}

test('Low draws straight to the screen; High draws through ten small post passes, under two screens of pixels in all', async ({ page }) => {
  await open(page, 'low');
  const low = await drawn(page);
  expect(low.postPasses).toBe(0);
  expect(low.postBytes).toBe(0);
  await open(page, 'high');
  const high = await drawn(page);
  // the bright light taken to half size, four levels down and four back up, and the composite: most of
  // them on small targets, so the pixels written come to less than two screens' worth
  expect(high.postPasses).toBe(10);
  expect(high.postFrames).toBeLessThan(2);
  expect(high.postBytes).toBeGreaterThan(0);
  console.log(`Low: ${low.calls} draw calls, no post pass; High: ${high.calls} draw calls, ${high.postPasses} post passes over ${high.postFrames.toFixed(2)} screens, ${(high.postBytes / 1e6).toFixed(1)} MB of targets`);
});

test('the bloom setting turns the bloom up and down, and brightness lifts the picture, on High and on Low', async ({ page }) => {
  test.setTimeout(360_000);
  for (const preset of ['high', 'low']) {
    await open(page, preset);
    const none = await meanWith(page, { bloom: 0, brightness: 100 });
    const full = await meanWith(page, { bloom: 150, brightness: 100 });
    const dim = await meanWith(page, { bloom: 100, brightness: 50 });
    const bright = await meanWith(page, { bloom: 100, brightness: 150 });
    console.log(`${preset}: bloom 0% ${none.toFixed(1)}, 150% ${full.toFixed(1)}; brightness 50% ${dim.toFixed(1)}, 150% ${bright.toFixed(1)}`);
    // High: the lamps' bloom spreads over the ceiling; Low: only the glow drawn round them
    expect(full - none, `${preset} bloom`).toBeGreaterThan(preset === 'high' ? 3 : 0.5);
    expect(bright - dim, `${preset} brightness`).toBeGreaterThan(15);
  }
});
