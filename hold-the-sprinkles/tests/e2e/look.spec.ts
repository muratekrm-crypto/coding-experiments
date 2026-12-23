// The look's costs and settings (docs/SPEC.md, "Look.", "Lighting and rendering" and the comfort options;
// M6-17, M6-4). Low and the test preset draw straight to the screen, as before the art pass: no half-float
// target, no bloom, no tilt-shift, no full-screen pass. Medium and High draw the world into a half-float
// target and add the bloom, the tilt-shift and the tone curve in passes of their own. The bloom setting
// turns the bloom up and down (and the glow drawn round the lamps on every preset); the brightness setting
// lifts or lowers the whole picture on every preset. Both are measured on the picture itself, looking up at
// the pendant lamps. The tilt-shift softens the top and bottom of the frame and leaves its middle as it
// was; reduced motion takes it away. It is measured on the 3D view alone, the interface hidden.

import type { Page } from '@playwright/test';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';
import { decodePng } from '../../tools/png.ts';
import { expect, test } from './fixtures.ts';

interface Drawn {
  calls: number;
  postPasses: number;
  postFrames: number;
  postBytes: number;
  postTilt: number;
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

/** Mean brightness (0..255) of what the world draws above the hand and below the counter, with a setting changed: the interface over it hidden (D371). */
async function meanWith(page: Page, patch: Record<string, number>): Promise<number> {
  await page.evaluate((p) => {
    const h = window.__hts!;
    h.settings(p);
    document.getElementById('ui')!.style.opacity = '0';
    h.draw();
  }, patch);
  const img = decodePng(await page.screenshot({ type: 'png', clip: { x: 0, y: 120, width: 1280, height: 480 } }));
  await page.evaluate(() => {
    document.getElementById('ui')!.style.opacity = '';
  });
  let sum = 0;
  for (let i = 0; i < img.rgba.length; i += 4) sum += 0.2126 * img.rgba[i] + 0.7152 * img.rgba[i + 1] + 0.0722 * img.rgba[i + 2];
  return sum / (img.width * img.height);
}

test('Low draws straight to the screen; High draws through thirteen small post passes, under two screens of pixels in all', async ({ page }) => {
  await open(page, 'low');
  const low = await drawn(page);
  expect(low.postPasses).toBe(0);
  expect(low.postBytes).toBe(0);
  expect(low.postTilt).toBe(0);
  await open(page, 'high');
  const high = await drawn(page);
  // the bright light taken to half size, four levels down and four back up, the scene itself taken down
  // three levels for the tilt-shift, and the composite: all but the last on small targets, so the pixels
  // written come to less than two screens' worth
  expect(high.postPasses).toBe(13);
  expect(high.postFrames).toBeLessThan(2);
  expect(high.postBytes).toBeGreaterThan(0);
  expect(high.postTilt).toBeGreaterThan(0);
  console.log(`Low: ${low.calls} draw calls, no post pass; High: ${high.calls} draw calls, ${high.postPasses} post passes over ${high.postFrames.toFixed(3)} screens, ${(high.postBytes / 1e6).toFixed(1)} MB of targets`);
  // with reduced motion the tilt-shift's three levels are not made: the bloom and the composite alone
  await page.evaluate(() => {
    const h = window.__hts!;
    h.settings({ reducedMotion: true });
    h.draw();
  });
  const calm = await drawn(page);
  expect(calm.postPasses).toBe(10);
  expect(calm.postTilt).toBe(0);
  console.log(`High with reduced motion: ${calm.calls} draw calls, ${calm.postPasses} post passes over ${calm.postFrames.toFixed(3)} screens, ${(calm.postBytes / 1e6).toFixed(1)} MB of targets`);
  await open(page, 'test');
  const tp = await drawn(page);
  expect(tp.postPasses).toBe(0);
  expect(tp.postTilt).toBe(0);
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

/** Out on the house donut's sprinkled ground (zone 5's stars), looking down across it: stars from the top of the frame to the bottom. */
const OVER_THE_STARS = `h.overlay('none');
  h.command({ t: 'tool', tool: 0 });
  h.teleport(0.25, 0.02);
  h.look(0, -0.7);
  h.draw();`;

/**
 * The 3D view alone (the interface over it hidden), drawn now: its luminance (0..255), row by row. The
 * heads-up display is page markup over the canvas: the tilt-shift does not touch it, and it is left out here.
 */
async function frame(page: Page): Promise<{ w: number; h: number; lum: Float64Array }> {
  await page.evaluate(() => {
    document.getElementById('ui')!.style.opacity = '0';
    window.__hts!.draw();
  });
  const img = decodePng(await page.screenshot({ type: 'png' }));
  await page.evaluate(() => {
    document.getElementById('ui')!.style.opacity = '';
  });
  const lum = new Float64Array(img.width * img.height);
  for (let i = 0; i < lum.length; i++) lum[i] = 0.2126 * img.rgba[i * 4] + 0.7152 * img.rgba[i * 4 + 1] + 0.0722 * img.rgba[i * 4 + 2];
  return { w: img.width, h: img.height, lum };
}

/** Local contrast of rows [y0, y1): the mean step in luminance to the next pixel along and down. */
function contrast(f: { w: number; lum: Float64Array }, y0: number, y1: number): number {
  let s = 0;
  let n = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = 0; x < f.w - 1; x++) {
      const i = y * f.w + x;
      s += Math.abs(f.lum[i + 1] - f.lum[i]) + Math.abs(f.lum[i + f.w] - f.lum[i]);
      n++;
    }
  }
  return s / n;
}

/** The largest difference in luminance between two frames over rows [y0, y1). */
function largestStep(a: { w: number; lum: Float64Array }, b: { lum: Float64Array }, y0: number, y1: number): number {
  let m = 0;
  for (let i = y0 * a.w; i < y1 * a.w; i++) m = Math.max(m, Math.abs(a.lum[i] - b.lum[i]));
  return m;
}

test('the tilt-shift softens the top and bottom of the frame on High and leaves its middle as it was; reduced motion takes it away', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('./?test=1&fresh&preset=high');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate((stage) => {
    const h = window.__hts!;
    h.freeze(true);
    new Function('h', stage)(h);
  }, OVER_THE_STARS);
  const on = await frame(page);
  expect((await drawn(page)).postTilt).toBeGreaterThan(0);
  await page.evaluate(() => window.__hts!.tiltShift(false));
  const off = await frame(page);
  expect((await drawn(page)).postTilt).toBe(0);
  await page.evaluate(() => {
    const h = window.__hts!;
    h.tiltShift(true);
    h.settings({ reducedMotion: true });
  });
  const calm = await frame(page);
  expect((await drawn(page)).postTilt).toBe(0);

  // the bands: the top and bottom eighths of the frame, and its middle two fifths (the sharp band)
  const H = on.h;
  const top = [0, Math.round(H / 8)] as const;
  const bottom = [H - Math.round(H / 8), H - 1] as const;
  const middle = [Math.round(H * 0.3), Math.round(H * 0.7)] as const;
  const c = (f: typeof on, b: readonly [number, number]): number => contrast(f, b[0], b[1]);
  console.log(
    `local contrast (mean luminance step): top ${c(on, top).toFixed(2)} with the tilt-shift, ${c(off, top).toFixed(2)} without, ${c(calm, top).toFixed(2)} with reduced motion; ` +
      `bottom ${c(on, bottom).toFixed(2)}, ${c(off, bottom).toFixed(2)}, ${c(calm, bottom).toFixed(2)}; middle ${c(on, middle).toFixed(2)}, ${c(off, middle).toFixed(2)}, ${c(calm, middle).toFixed(2)}`,
  );
  // softer at the top and bottom: a quarter of the fine detail gone or more
  expect(c(on, top), 'top').toBeLessThan(c(off, top) * 0.75);
  expect(c(on, bottom), 'bottom').toBeLessThan(c(off, bottom) * 0.75);
  // the middle not touched at all: the same picture to the last level
  expect(largestStep(on, off, middle[0], middle[1]), 'middle').toBe(0);
  // reduced motion: the top and bottom as they are without it
  expect(largestStep(calm, off, top[0], top[1]), 'top with reduced motion').toBeLessThanOrEqual(1);
  expect(largestStep(calm, off, bottom[0], bottom[1]), 'bottom with reduced motion').toBeLessThanOrEqual(1);
});
