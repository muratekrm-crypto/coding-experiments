// What the glaze and small glossy things reflect of the room, read from the picture (job M7-19).
//
// The ring closes without a line: the donut's cells are numbered round it, and cell 0 stands beside the last one in
// the middle of the Pass, under the player's first steps. What the glaze's shader takes from a cell's number has to
// come round there: its swell did not, and the reflections broke along a straight line in the first picture of the
// game. (The noise itself, as numbers: tests/rules/ringnoise.test.ts.) The player stands on that line and looks along
// it, so it is the upright line through the middle of the picture, and the change from each column of pixels to the
// next is measured over the glaze: the step at the line may be no more than the steps beside it.
//
// And a small round thing shows no wires: where one pixel of it takes in more of the ceiling than a light strip, the
// strips fade (src/render/glsl.ts, reflW), and do not run over it as a net of bright lines.

import type { Page } from '@playwright/test';
import { FINDS } from '../../src/content/finds.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';
import { expect, test } from './fixtures.ts';
import { own } from './stage.ts';

/** Metres from the crown of the donut, the way faced and the pitch (radians), and the rows looked at (of the height: only glaze in their middle). */
const VIEWS = [
  { what: 'the Pass, from where the shift begins', at: 2.45, yaw: -Math.PI / 2, pitch: -0.32, rows: [0.6, 0.95] },
  { what: "the Pass, at the player's feet", at: 1.4, yaw: -Math.PI / 2, pitch: -0.9, rows: [0.05, 0.95] },
] as const;

/** How far apart neighbouring columns are in the picture's middle: the step at the line, and the steps beside it. */
async function steps(page: Page, rows: readonly [number, number]): Promise<{ line: number; beside: number[] }> {
  const png = (await page.screenshot()).toString('base64');
  return page.evaluate(
    async ({ png, rows }) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + png;
      await img.decode();
      const c = new OffscreenCanvas(img.width, img.height);
      const g = c.getContext('2d')!;
      g.drawImage(img, 0, 0);
      const [y0, y1] = rows.map((r) => Math.round(r * c.height));
      const half = 24;
      const x0 = c.width / 2 - half;
      const d = g.getImageData(x0, y0, half * 2, y1 - y0).data;
      const step = (x: number): number => {
        let sum = 0;
        for (let y = 0; y < y1 - y0; y++) for (let k = 0; k < 3; k++) sum += Math.abs(d[(y * half * 2 + x) * 4 + k] - d[(y * half * 2 + x - 1) * 4 + k]);
        return sum / (y1 - y0) / 3;
      };
      const beside: number[] = [];
      for (let x = 1; x < half * 2; x++) if (Math.abs(x - half) > 1) beside.push(step(x));
      // the line may fall a pixel to either side of the middle
      return { line: Math.max(step(half - 1), step(half), step(half + 1)), beside };
    },
    { png, rows },
  );
}

for (const preset of ['low', 'high'])
  test(`no line across the glaze where the ring closes, on ${preset}`, async ({ page }) => {
    await page.goto(`./?test=1&fresh&preset=${preset}`);
    await page.waitForFunction(() => window.__hts?.ready === true);
    await page.addStyleTag({ content: '.hud, .overlay { display: none !important; }' });
    await page.evaluate(() => {
      const h = window.__hts!;
      h.freeze(true);
      h.overlay('none');
      h.tiltShift(false);
    });
    for (const view of VIEWS) {
      await page.evaluate(
        ({ v, yaw, pitch }) => {
          const h = window.__hts!;
          h.teleport(0, v);
          h.look(yaw, pitch);
          h.advance(0.3, 10, { drawEvery: 1000 });
          h.draw();
        },
        { v: view.at / R_TUBE, yaw: view.yaw, pitch: view.pitch },
      );
      const s = await steps(page, view.rows);
      const most = Math.max(...s.beside);
      expect(most, `${view.what}: something is drawn there`).toBeGreaterThan(0.02);
      expect(s.line, `${view.what}: the step at the line, against at most ${most.toFixed(2)} beside it`).toBeLessThan(most * 1.3 + 0.15);
    }
  });

test('no net of bright lines on a small round thing: a marble a metre off', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=high');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.addStyleTag({ content: '.hud, .overlay { display: none !important; }' });
  await page.evaluate((code) => {
    const h = window.__hts!;
    h.freeze(true);
    h.overlay('none');
    h.tiltShift(false);
    new Function('h', code)(h);
  }, own([['paper.cert', 6]]));
  await page.evaluate(
    ({ k, rm, rt }) => {
      const h = window.__hts!;
      h.uncoverFind(k);
      const [u, v] = h.findsView(k).lies!;
      h.teleport(u + 1.1 / (rm + rt * Math.sin(v)), v);
      h.lookAt(u, v);
      h.advance(1, 10, { drawEvery: 1000 });
      h.draw();
    },
    { k: FINDS.findIndex((f) => f.id === 'marble'), rm: R_MAJOR, rt: R_TUBE },
  );
  const png = (await page.screenshot()).toString('base64');
  const seen = await page.evaluate(async (png) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + png;
    await img.decode();
    const c = new OffscreenCanvas(img.width, img.height);
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0);
    // the upper left of the marble, which mirrors the ceiling, clear of the lamp's glint and of the flames in its glass,
    // and inside one ribbon of the glass: where two blues meet there is an edge, which is no light (D517)
    const [w, h] = [12, 22];
    const d = g.getImageData(616, 346, w, h).data;
    const at = (x: number, y: number): number => (d[(y * w + x) * 4] + d[(y * w + x) * 4 + 1] + d[(y * w + x) * 4 + 2]) / 3;
    let line = 0;
    let blue = 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 2] > d[(y * w + x) * 4] + 60) blue++;
        // a line a pixel wide: how much brighter a pixel is than both the pixels beside it, or than the one over and
        // the one under it (a light with a width of its own, a pane or a lamp, is as bright on one side at least)
        if (x >= 1 && x < w - 1) line = Math.max(line, at(x, y) - Math.max(at(x - 1, y), at(x + 1, y)));
        if (y >= 1 && y < h - 1) line = Math.max(line, at(x, y) - Math.max(at(x, y - 1), at(x, y + 1)));
      }
    return { line, blue: blue / (w * h) };
  }, png);
  expect(seen.blue, 'the marble fills the patch looked at').toBeGreaterThan(0.99);
  // (levels of 255: 12 when the room's picture is taken as sharp as it is whatever a pixel takes in, 4 as it is)
  expect(seen.line).toBeLessThan(8);
});
