// The picture behind the title (docs/SPEC.md, "Onboarding"; job M7-24): the whole donut on its plate in the diner, from
// a camera of its own (its framing: tests/rules/titleshot.test.ts). A donut nobody has touched stands there at closing
// time; with a shift saved it is that shift's, as far as it has come, at its time of day, and nothing of it is played,
// taken or written by being shown. The benchmark behind the title still times the view at work (D452).

import type { Page } from '@playwright/test';
import { R_MAJOR, R_TUBE, TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { expect, test } from './fixtures.ts';

interface Drawn {
  cam: [number, number, number];
  up: [number, number, number];
  timed: [number, number, number];
  hand: number;
  daylight: number;
  removed: number;
}

const drawn = (page: Page): Promise<Drawn> =>
  page.evaluate(() => {
    const r = window.__hts!.render() as Record<string, number>;
    return { cam: [r.camX, r.camY, r.camZ], up: [r.upX, r.upY, r.upZ], timed: [r.timedX, r.timedY, r.timedZ], hand: r.hand, daylight: r.daylight, removed: (window.__hts!.state() as { removed: number }).removed } as Drawn;
  });

async function title(page: Page, more = '&preset=test'): Promise<void> {
  await page.goto(`./?test=1${more}`);
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title');
  await expect(page.locator('canvas#view')).toHaveClass(/comes/);
}

const far = (p: readonly number[]): number => Math.hypot(p[0], p[1], p[2]);

test('a first visit sees the whole donut from out over the counter, at closing time, no tool in front of it; New Shift starts in the morning @check', async ({ page }) => {
  await title(page);
  await page.waitForTimeout(400);
  const d = await drawn(page);
  expect(far(d.cam)).toBeGreaterThan(400);
  expect(d.up[1]).toBeGreaterThan(0.9);
  expect(d.hand).toBe(0);
  expect(d.daylight).toBe(3);
  await page.click('.title-btn.new');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  await page.evaluate(() => window.__hts!.draw());
  const at = await drawn(page);
  expect(at.daylight).toBe(0);
  expect(Math.hypot(at.cam[0] - R_MAJOR, at.cam[1], at.cam[2])).toBeLessThan(R_TUBE + 4);
  expect(at.hand).toBe(1);
});

test('the menu, the time cards and the language switch leave the whole donut to be seen, in windows of every common shape', async ({ page }) => {
  await title(page);
  for (const [w, h] of [[1280, 800], [1280, 720], [1536, 730], [1920, 950], [900, 1000]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => window.__hts!.draw());
    const seen = await page.evaluate(
      ([R, r]) => {
        const c = window.__hts!.render() as Record<string, number>;
        const tan = Math.tan((c.fov * Math.PI) / 360);
        // the donut's skin, point by point, in page pixels
        const on: [number, number][] = [];
        for (let a = 0; a < 360; a += 3)
          for (let b = 0; b < 360; b += 10) {
            const out = R + r * Math.cos((b * Math.PI) / 180);
            const d = [Math.cos((a * Math.PI) / 180) * out - c.camX, r * Math.sin((b * Math.PI) / 180) - c.camY, Math.sin((a * Math.PI) / 180) * out - c.camZ];
            const f = d[0] * c.fwdX + d[1] * c.fwdY + d[2] * c.fwdZ;
            const x = (d[0] * c.rightX + d[1] * c.rightY + d[2] * c.rightZ) / f / tan;
            const y = (d[0] * c.upX + d[1] * c.upY + d[2] * c.upZ) / f / tan;
            on.push([innerWidth / 2 + (x * innerHeight) / 2, ((1 - y) * innerHeight) / 2]);
          }
        const over: string[] = [];
        for (const s of ['.title-sign', '.title-menu', '.title-cards-head', '.title-lang', '.timecard']) {
          for (const e of document.querySelectorAll(s)) {
            const q = e.getBoundingClientRect();
            // (a hair's breadth under a card's upper edge is no loss)
            const deep = Math.max(0, ...on.map(([x, y]) => (x > q.left && x < q.right && y > q.top && y < q.bottom ? Math.min(y - q.top, q.bottom - y) : 0)));
            if (deep > innerHeight * 0.03) over.push(`${s} covers ${deep.toFixed(0)} px of it`);
          }
        }
        return { over, outside: on.filter(([x, y]) => x < 0 || x > innerWidth || y < 0 || y > innerHeight).length };
      },
      [R_MAJOR, R_TUBE],
    );
    expect(seen, `${w} x ${h}`).toEqual({ over: [], outside: 0 });
  }
});

test('with a shift saved, the donut is that shift, at its time of day; it is only shown: the save is as it was, and Continue opens it', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  const was = await page.evaluate(async () => {
    const h = window.__hts!;
    h.freeze(true);
    h.fixture('2h');
    if (!(await h.save())) throw new Error('not saved');
    return { removed: (h.state() as { removed: number }).removed, hash: h.hash(), day: (h.render() as Record<string, number>).daylight };
  });
  expect(was.removed).toBeGreaterThan(TOTAL_SPRINKLES / 100);
  await title(page);
  await page.waitForTimeout(400);
  const cards = await page.evaluate(() => JSON.stringify(window.__hts!.cards()));
  const d = await drawn(page);
  expect(d.removed).toBe(was.removed);
  expect(d.daylight).toBe(was.day);
  expect(far(d.cam)).toBeGreaterThan(400);
  // shown for a while, by a title nobody touches: no tick of it is played, no slot is open, the save is the same
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => window.__hts!.hash())).toBe(was.hash);
  expect(await page.evaluate(() => window.__hts!.slot())).toBeNull();
  expect(await page.evaluate(() => JSON.stringify(window.__hts!.cards()))).toBe(cards);
  // a new shift from here is a new one, whole
  await page.click('.title-btn.new');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  await page.evaluate(() => window.__hts!.draw());
  const fresh = await drawn(page);
  expect(fresh.removed).toBe(0);
  expect(fresh.daylight).toBe(0);
  // and the saved one opens where it was left
  await title(page);
  await page.click('.timecard[data-slot="1"] button[data-action="play"]');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  expect((await drawn(page)).removed).toBeGreaterThanOrEqual(was.removed);
  expect(await page.evaluate(() => window.__hts!.slot())).toBe(1);
});

test('the benchmark behind the title times the view at work, from the eyes at the Pass, and leaves the title its own picture', async ({ page }) => {
  // (by itself a software renderer is Low by its name; asked for from the settings it is measured, for real: quality.spec.ts)
  await page.setViewportSize({ width: 640, height: 400 });
  await title(page, '&bench');
  expect(far((await drawn(page)).timed)).toBe(0);
  await page.click('.title-btn.settings');
  await page.locator('#set-measure').scrollIntoViewIfNeeded();
  await page.click('#set-measure');
  await page.waitForFunction(() => {
    const r = window.__hts!.render() as Record<string, number>;
    return Math.hypot(r.timedX, r.timedY, r.timedZ) > 1;
  }, undefined, { timeout: 60_000 });
  const d = await drawn(page);
  // (the player's eyes at the spawn: on the Pass, on top of the ring)
  expect(Math.hypot(d.timed[0] - R_MAJOR, d.timed[1] - R_TUBE, d.timed[2])).toBeLessThan(5);
  expect(far(d.cam)).toBeGreaterThan(400);
  expect(d.hand).toBe(0);
});
