// The wages panel tells the truth about the shift on screen. The rate under the
// wages comes from the shift's own saved record, so it is right the moment a
// saved shift continues (no jump from whatever the title was doing). While a
// certificate on credit is paid off, the wages say what is still owed, a pour's
// sales slip says that half went to it, and the end of it is announced. The hooks stage (a
// fixture, a debt, plucks and pours through the rules) and observe; the shift
// is continued with a real click.

import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { passProp } from '../../src/content/pass.ts';
import { EN } from '../../src/content/strings/en.ts';
import { BTN_POUR, BTN_USE, geom } from '../../src/sim/index.ts';
import { earnRate } from '../../src/ui/clockdata.ts';
import { buildFixture } from '../../tools/balance/fixtures.ts';
import { expect, layoutProblems, test } from './fixtures.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page; its one picture is of the page's wages.
test.use({ paint: 'looked at' });

// Not under test-results/: Playwright empties that folder at the start of every run.
const OUT = 'artifacts/screens';

const { R_MAJOR, R_TUBE } = geom;
const chute = passProp('chute');
const fill = (s: string, vars: Record<string, string | number>): string => s.replace(/\{(\w+)\}/g, (_m, k: string) => String(vars[k]));
/** Dollars in the panel's text ("$1,234.56/min"). */
const dollars = (text: string | null): number => Number((text ?? '').replace(/[^0-9.]/g, ''));

async function openTitle(page: Page): Promise<void> {
  await page.goto('./?test=1&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
}

async function clockIn(page: Page, selector: string): Promise<void> {
  await page.click(selector);
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
}

/** Ticks a pour is held for: every payment in it can lose half a thousandth of a cent to rounding. */
const POUR_TICKS = 400;

/** Pluck about a pouchful through the rules where the shift began, walk to the chute and pour it all; return the money side of the state. */
async function pluckAndPour(page: Page, spawn: { u: number; v: number }): Promise<{ debt: number; money: number; earned: number }> {
  return page.evaluate(
    ({ use, pour, ticks, at }) => {
      const h = window.__hts!;
      h.teleport(at.u0, at.v0);
      for (let i = 0; i < 20; i++) {
        const t = h.nearestTarget();
        if (!t) break;
        h.look(t.yaw, t.pitch);
        h.play(22, { aimYaw: t.yaw, aimPitch: t.pitch, buttons: use }, 0);
      }
      h.teleport(at.u, at.v);
      h.play(ticks, { buttons: pour }, 0);
      const s = h.state();
      return { debt: s.debt as number, money: s.money as number, earned: s.earned as number };
    },
    {
      use: BTN_USE,
      pour: BTN_POUR,
      ticks: POUR_TICKS,
      at: { u: (chute.x + 1.0) / R_MAJOR, v: (chute.y + 0.7) / R_TUBE, u0: spawn.u, v0: spawn.v },
    },
  );
}

test('after Continue, the rate under the wages is the saved shift\'s own, not a jump from the title', async ({ page }) => {
  // the reference player's first five minutes, worked out in Node exactly as the page loads it
  const r = earnRate(buildFixture('5min').sim);
  const want = Math.floor(Math.floor(r.mcPerMin) / 1000) / 100;
  expect(want).toBeGreaterThan(0);

  await openTitle(page);
  await clockIn(page, '.title-btn.new');
  await page.evaluate(async () => {
    const h = window.__hts!;
    h.freeze(true);
    h.fixture('5min');
    h.draw();
    if (!(await h.save())) throw new Error('the save failed');
  });
  expect(dollars(await page.locator('.money-rate').textContent())).toBe(want);

  // back to the title after a reload, a moment there, then Continue with a click
  await page.reload();
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
  await page.waitForTimeout(1200);
  await clockIn(page, '.title-btn.continue');
  await page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    h.draw();
  });
  // the game has run on for a moment, so the minute behind it moved a little: within 3%
  const got = dollars(await page.locator('.money-rate').textContent());
  expect(Math.abs(got - want) / want).toBeLessThan(0.03);
});

test('while a credit is paid off, the wages say what is owed, a pour says half went to it, and the end is said', async ({ page }) => {
  await openTitle(page);
  await clockIn(page, '.title-btn.new');
  const debtLine = page.locator('.money-debt');
  const spawn = await page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    h.overlay('none');
    h.draw();
    const p = h.state().player as { u: number; v: number };
    return { u: p.u, v: p.v };
  });
  await expect(debtLine).toBeHidden();

  // owed: $0.25 (staged as if a certificate had been issued on credit)
  const owed = 25_000;
  await page.evaluate((mc) => {
    const h = window.__hts!;
    h.owe(mc);
    h.draw();
  }, owed);
  await expect(debtLine).toBeVisible();
  await expect(debtLine).toHaveText(fill(EN['hud.debt'], { v: '$0.25' }));

  // a pour: half of what it earned went to the debt, and its sales slip says so (job M6-20: the slip over the pouch
  // took the money pop's place for a pour)
  const before = await page.evaluate(() => window.__hts!.state());
  const after = await pluckAndPour(page, spawn);
  const earned = after.earned - (before.earned as number);
  const cut = owed - after.debt;
  expect(earned).toBeGreaterThan(0);
  expect(after.debt).toBeGreaterThan(0);
  expect(after.money - (before.money as number)).toBe(earned - cut);
  expect(cut).toBeGreaterThanOrEqual(Math.floor(earned / 2) - POUR_TICKS / 2); // half of each payment, rounded down per payment
  expect(cut).toBeLessThanOrEqual(Math.ceil(earned / 2));
  await expect(page.locator('.hud-slip.show .slip-credit')).toHaveText(EN['slip.credit']);
  const left = `$${(Math.ceil(after.debt / 1000) / 100).toFixed(2)}`;
  await expect(debtLine).toHaveText(fill(EN['hud.debt'], { v: left }));
  expect(await layoutProblems(page)).toEqual([]);
  mkdirSync(OUT, { recursive: true });
  await page.locator('.hud-money').screenshot({ path: `${OUT}/credit-wages.png` });

  // pour until it is paid off: the line goes and the HUD says the wages are whole again
  let debt = after.debt;
  for (let i = 0; i < 12 && debt > 0; i++) debt = (await pluckAndPour(page, spawn)).debt;
  expect(debt).toBe(0);
  await expect(debtLine).toBeHidden();
  await expect(page.locator('.hint')).toHaveText(EN['hud.creditPaid']);

  // the last of a credit paid by a pour the game was saved in the middle of: its slip, printed in the shift opened
  // again, says so all the same (its start was heard in another sitting; job M7-13)
  await page.evaluate(
    ({ use, pour, at }) => {
      const h = window.__hts!;
      h.owe(2_000);
      h.teleport(at.u0, at.v0);
      for (let i = 0; i < 20; i++) {
        const t = h.nearestTarget();
        if (!t) break;
        h.look(t.yaw, t.pitch);
        h.play(22, { aimYaw: t.yaw, aimPitch: t.pitch, buttons: use }, 0);
      }
      h.teleport(at.u, at.v);
      h.play(2, { buttons: pour }, 0);
    },
    { use: BTN_USE, pour: BTN_POUR, at: { u: (chute.x + 1.0) / R_MAJOR, v: (chute.y + 0.7) / R_TUBE, u0: spawn.u, v0: spawn.v } },
  );
  expect(await page.evaluate(() => window.__hts!.state())).toMatchObject({ pouring: true });
  expect(await page.evaluate(() => window.__hts!.state().debt as number)).toBeGreaterThan(0);
  await page.evaluate(() => window.__hts!.save());
  await openTitle(page);
  await page.evaluate(() => window.__hts!.freeze(true));
  await clockIn(page, '[data-key="1:play"]');
  await page.evaluate((pour) => {
    const h = window.__hts!;
    h.draw();
    if (!h.state().pouring) throw new Error('the pour did not come back with the save');
    h.play(400, { buttons: pour }, 0);
  }, BTN_POUR);
  expect(await page.evaluate(() => window.__hts!.state().debt)).toBe(0);
  await expect(page.locator('.hud-slip.show .slip-credit')).toHaveText(EN['slip.creditPaid']);
});
