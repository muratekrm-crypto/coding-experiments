// The candy drawn far larger than life behind the title (src/render/afar.ts; job M7-30): that it can be made out, that it says what the
// grid says (cleared ground lies bare, whole ground is strewn), and that every zone keeps the colour the far field's own count gives it.
// (The cold open's flight, which shows it at every size: glaze.spec.ts. What it looks like, at every size of window:
// docs/screenshots/m7/afar/.)

import type { Page } from '@playwright/test';
import { TU, TU_SHIFT, TV } from '../../src/sim/geom.ts';
import { decodePng } from '../../tools/png.ts';
import { expect, test } from './fixtures.ts';
import { H, Mean, W, deltaE, frostingOf, grainOf, hexOf, tileOfXY, type Cam, type Frame } from './ground.ts';

test.use({ paint: 'looked at' });

async function title(page: Page, preset: string): Promise<void> {
  await page.goto(`./?test=1&preset=${preset}`);
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title');
  await expect(page.locator('canvas#view')).toHaveClass(/comes/);
  await page.addStyleTag({ content: '#ui { opacity: 0 !important; } canvas#view { transition: none !important; }' });
  await page.evaluate(() => window.__hts!.freeze(true));
}

async function shot(page: Page): Promise<Frame> {
  await page.evaluate(() => window.__hts!.draw());
  return { cam: (await page.evaluate(() => window.__hts!.render())) as unknown as Cam, rgba: decodePng(await page.screenshot({ type: 'png' })).rgba };
}

/** Each tile: sprinkles left, sprinkles at first, its zone. */
const tiles = (page: Page): Promise<number[][]> =>
  page.evaluate((n) => window.__hts!.tiles(Array.from({ length: n }, (_, i) => i)).map((t) => [t[0], t[1], t[3]]), TU * TV);

for (const preset of ['low', 'high'])
  test(`the title's donut is strewn with candy that can be made out, and every zone keeps its colour at every time of day (${preset})`, async ({ page }) => {
    test.setTimeout(240_000);
    await title(page, preset);
    const zoneOf = (await tiles(page)).map((t) => t[2]);
    for (let day = 0; day < 4; day++) {
      await page.evaluate((d) => window.__hts!.daylight(d), day);
      const candy = await shot(page);
      await page.evaluate(() => window.__hts!.larger(false));
      const sugar = await shot(page);
      await page.evaluate(() => window.__hts!.larger(true));
      const { on, at } = frostingOf(candy.cam, 0, H);
      const g = grainOf(candy.rgba, on);
      const was = grainOf(sugar.rgba, on);
      const a = Array.from({ length: 11 }, () => new Mean());
      const b = Array.from({ length: 11 }, () => new Mean());
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          if (!on[y * W + x]) continue;
          const k = ((y >> 2) * (W / 4 + 1) + (x >> 2)) * 2;
          const z = zoneOf[tileOfXY(at[k], at[k + 1])];
          a[z].add(candy.rgba, (y * W + x) * 4);
          b[z].add(sugar.rgba, (y * W + x) * 4);
        }
      const off: string[] = [];
      for (let z = 1; z <= 10; z++) if (a[z].n > 1000) off.push(`${z} ${deltaE(a[z].rgb, b[z].rgb).toFixed(1)}`);
      console.log(`${preset}, light ${day}: ${g.next.toFixed(1)} from one pixel to the next, ${g.third.toFixed(1)} to the third, ${g.left.toFixed(1)} left once blurred (without it ${was.left.toFixed(1)}); zones off by ${off.join(', ')} dE`);
      expect.soft(g.left, `what can be made out, light ${day}`).toBeGreaterThan(15);
      expect.soft(g.next / g.third, `one pixel to the next against one to the third, light ${day}`).toBeLessThan(0.72);
      expect.soft(was.left, `the measure tells it from the far field's smooth sugar, light ${day}`).toBeLessThan(6);
      for (let z = 1; z <= 10; z++) {
        // (zones 1 and 2, round the Pass, are a few hundred pixels from there)
        if (a[z].n <= 1000) continue;
        expect.soft(deltaE(a[z].rgb, b[z].rgb), `zone ${z}, light ${day}: ${hexOf(a[z].rgb)} for ${hexOf(b[z].rgb)}`).toBeLessThan(15);
      }
    }
  });

test("a saved shift's donut on the title is bare where it is cleared and strewn where it is whole", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('./?test=1&fresh&preset=low');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(async () => {
    const h = window.__hts!;
    h.freeze(true);
    h.fixture('3h');
    if (!(await h.save())) throw new Error('not saved');
  });
  await title(page, 'low');
  const now = await tiles(page);
  const left = now.map((t) => (t[1] > 0 ? t[0] / t[1] : 0));
  const f = await shot(page);
  const { on, at } = frostingOf(f.cam, 0, H);
  // for every pixel, what is left on every tile within some 7 m of it: nothing, all of it, or neither
  const bare = new Uint8Array(W * H);
  const whole = new Uint8Array(W * H);
  const kinds = new Map<number, number>();
  const reach = 4;
  const kindOf = (tile: number): number => {
    const known = kinds.get(tile);
    if (known !== undefined) return known;
    const ti = tile & (TU - 1);
    const tj = tile >> TU_SHIFT;
    let least = 1;
    let most = 0;
    for (let j = Math.max(0, tj - reach); j <= Math.min(TV - 1, tj + reach); j++)
      for (let i = -reach; i <= reach; i++) {
        const t = (j << TU_SHIFT) | ((ti + i + TU) & (TU - 1));
        least = Math.min(least, left[t]);
        most = Math.max(most, left[t]);
      }
    const kind = most === 0 ? 1 : least > 0.98 ? 2 : 0;
    kinds.set(tile, kind);
    return kind;
  };
  let nBare = 0;
  let nWhole = 0;
  for (let i = 0; i < W * H; i++) {
    if (!on[i]) continue;
    const k = (((i / W) >> 2) * (W / 4 + 1) + ((i % W) >> 2)) * 2;
    const kind = kindOf(tileOfXY(at[k], at[k + 1]));
    if (kind === 1) nBare += bare[i] = 1;
    if (kind === 2) nWhole += whole[i] = 1;
  }
  // against the same picture with that candy left out, in which cleared ground is bare glaze with the room in it
  await page.evaluate(() => window.__hts!.larger(false));
  const without = await shot(page);
  const changed = (where: Uint8Array): number => {
    let sum = 0;
    let n = 0;
    for (let i = 0; i < W * H; i++) {
      if (!where[i]) continue;
      for (let c = 0; c < 3; c++) sum += Math.abs(f.rgba[i * 4 + c] - without.rgba[i * 4 + c]);
      n += 3;
    }
    return sum / Math.max(1, n);
  };
  const w = grainOf(f.rgba, whole);
  console.log(`the larger candy changes cleared ground by ${changed(bare).toFixed(2)} (of 255; ${nBare} pixels), whole ground by ${changed(whole).toFixed(1)} (${nWhole} pixels), where ${w.left.toFixed(1)} is left once blurred`);
  expect(nBare, 'cleared ground in the picture').toBeGreaterThan(5000);
  expect(nWhole, 'whole ground in the picture').toBeGreaterThan(5000);
  expect(changed(bare), 'nothing lies on cleared ground').toBeLessThan(0.3);
  expect(w.left, 'candy lies on whole ground').toBeGreaterThan(12);
});
