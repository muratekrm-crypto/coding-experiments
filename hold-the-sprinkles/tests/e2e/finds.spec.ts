// Finds in the browser (docs/SPEC.md, "Finds" and the feedback table; M4). An
// uncovered find glints only within the glint range, where the rules mark it.
// Interact over an uncovered find picks it up: the sting plays, a Lost & Found
// card slides in with its name, line, stars and bonus, the world runs slower
// for a moment (not with reduced motion), and the first find's hint waits for
// the first star's. The find goes on the shelf at the Pass, where Interact
// opens the Lost & Found screen zone by zone. Holding F takes the dowsing fork
// out: the tool card shows it in place of the tool it put away, with what its key
// does, and its gauge shows how warm it is; the needle and the readout add which way
// and how far, it ticks faster nearer, pins a find within six metres, and goes
// away when F is let go. The hooks stage where finds lie and what is owned;
// the keys are real.

import type { Page } from '@playwright/test';
import { CATALOG, CATALOG_INDEX, priceMc } from '../../src/content/catalog.ts';
import { FINDS } from '../../src/content/finds.ts';
import { passProp } from '../../src/content/pass.ts';
import { t } from '../../src/i18n/index.ts';
import { R_MAJOR, R_TUBE, TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { findBonusText } from '../../src/ui/finddata.ts';
import { FORK, TWEEZERS } from '../../src/ui/icons.ts';
import { expect, test } from './fixtures.ts';
import { ALL_CERTS, hintsDone, own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page, the state and the renderer's own counts.
test.use({ paint: 'looked at' });

interface State {
  tick: number;
  context: string;
  screen: string | null;
  stars: { free: number; earned: number };
  finds: number[];
  findMarks: number[];
  fork: { out: boolean; target: number; dist: number; heat: number; bearing: number };
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
const sounds = (page: Page): Promise<Record<string, number>> => page.evaluate(() => window.__hts!.feedback().sounds as Record<string, number>);
/** Frames of a tenth of a second (the clock is frozen); then the open screen. */
const tick = (page: Page, secs = 0.1, fps = 10): Promise<string | null> =>
  page.evaluate(
    ([s, f]) => {
      window.__hts!.advance(s, f);
      return window.__hts!.openScreen();
    },
    [secs, fps] as const,
  );
/** Play on through the game's own ticks and draw once at the end: a wait that costs one frame, not hundreds. */
const playOn = (page: Page, secs: number): Promise<void> => page.evaluate((s) => window.__hts!.play(Math.round(s * 60), {}, s), secs);
/** Ticks the world runs in `secs` of display time at 60 frames a second. */
const ticksIn = (page: Page, secs: number): Promise<number> =>
  page.evaluate((s) => {
    const h = window.__hts!;
    const t0 = h.state().tick as number;
    h.advance(s, 60);
    return (h.state().tick as number) - t0;
  }, secs);

/** Load a fresh shift, run the staging code in the page, and be at work with the world frozen. */
async function begin(page: Page, stage: string): Promise<void> {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate((code) => {
    const h = window.__hts!;
    h.freeze(true);
    new Function('h', code)(h);
  }, stage);
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
}

/** Uncover find `k` and stand `d` metres from it, looking at it. */
const standBy = (page: Page, k: number, d: number): Promise<void> =>
  page.evaluate(
    ([k, d, rm, rt]) => {
      const h = window.__hts!;
      h.uncoverFind(k);
      const [u, v] = h.findsView(k).lies!;
      h.teleport(u + d / (rm + rt * Math.sin(v)), v);
      h.lookAt(u, v);
      h.advance(0.2, 10);
    },
    [k, d, R_MAJOR, R_TUBE] as const,
  );

/** Two finds of zone 3 and one of zone 5, away from the Pass. */
const A = FINDS.findIndex((f) => f.id === 'fortuneSlip');
const B = FINDS.findIndex((f) => f.id === 'paperUmbrella');

test('a find: its glint within range, then picked up: the sting, the card, a slower moment, the hints in turn; the shelf and its screen', async ({ page }) => {
  // 3.6 minutes of its 4 in the M6 exit's first verify, beside a second worker (2026-12-22): about twice that (D438)
  test.setTimeout(480_000);
  // a new shift that has not been through its tutorial: the find's stars are its first, so the first find's
  // hint has to wait its turn behind the first star's (D145; the order is also tested in uilogic.test.ts)
  await begin(page, own([ALL_CERTS], { tutorial: false }));
  await tick(page, 0.3);
  // the hints the staging and the click bring (the certificates', the pointer's) have their turn first: one
  // covered by the first star's would come back ahead of the find's (M6-29)
  await hintsDone(page);

  // an uncovered find glints only within the glint range, where the rules see it and mark it on the map
  const glints = (): Promise<number> => page.evaluate(() => window.__hts!.findsView().glints);
  await standBy(page, A, 6);
  expect(await glints()).toBe(0);
  expect((await state(page)).findMarks[A]).toBe(0);
  await standBy(page, A, 3);
  expect(await glints()).toBe(1);
  expect((await state(page)).findMarks[A]).toBe(1);
  // within reach of an uncovered find, Interact offers to pick it up
  await standBy(page, A, 1);
  await expect(page.locator('.hud-prompt')).toContainText(t('hud.find', { key: '' }).trim());
  // half a second of display time runs 30 ticks before the pickup
  expect(Math.abs((await ticksIn(page, 0.5)) - 30)).toBeLessThanOrEqual(1);
  await page.keyboard.press('KeyE');
  await tick(page, 1 / 60, 60);
  let st = await state(page);
  expect(st.finds[A]).toBe(2);
  expect((await sounds(page)).sting).toBe(1);
  // the card: the shelf's name, the find, its line, its stars and its bonus in plain words
  const card = page.locator('.find-card');
  await expect(card).toHaveClass(/\bshow\b/);
  await expect(card.locator('.find-kind')).toHaveText(t('find.head'));
  await expect(card.locator('.find-title')).toHaveText(t(`find.${FINDS[A].id}.name` as never));
  await expect(card.locator('.find-line')).toHaveText(t(`find.${FINDS[A].id}.line` as never));
  await expect(card.locator('.find-bonus')).toHaveText(findBonusText(A));
  await expect(card.locator('.find-stars')).toContainText(String(FINDS[A].stars));
  // a slower moment: 0.6 of the pace for 0.6 s, then the full pace again
  const slow = await ticksIn(page, 0.5);
  expect(slow).toBeGreaterThanOrEqual(16);
  expect(slow).toBeLessThanOrEqual(20);
  await tick(page, 0.3, 60);
  expect(Math.abs((await ticksIn(page, 0.5)) - 30)).toBeLessThanOrEqual(1);
  // the find's stars are the first: the stars hint, then the find's own once it has gone
  st = await state(page);
  expect(st.stars.earned).toBe(FINDS[A].stars);
  await expect(page.locator('.hint.show')).toHaveText(t('hint.firstStar'));
  await playOn(page, 7.5);
  await expect(page.locator('.hint.show')).toHaveText(t('hint.firstFind'));
  await playOn(page, 7);
  await expect(card).not.toHaveClass(/\bshow\b/);

  // with reduced motion the second pickup keeps the pace
  await page.evaluate(() => window.__hts!.settings({ reducedMotion: true }));
  await standBy(page, B, 1);
  await page.keyboard.press('KeyE');
  await tick(page, 1 / 60, 60);
  expect((await state(page)).finds[B]).toBe(2);
  expect((await sounds(page)).sting).toBe(2);
  expect(Math.abs((await ticksIn(page, 0.5)) - 30)).toBeLessThanOrEqual(1);
  await page.evaluate(() => window.__hts!.settings({ reducedMotion: false }));

  // on the shelf at the Pass: Interact in front of it opens the Lost & Found
  expect(await page.evaluate(() => window.__hts!.findsView().shelved)).toBe(2);
  const shelf = passProp('shelf');
  await page.evaluate(
    ([u, v, yaw]) => {
      const h = window.__hts!;
      h.teleport(u, v);
      h.look(yaw, -0.2);
      h.advance(0.3, 10);
    },
    [(shelf.x + 0.9 * Math.cos(shelf.facing)) / R_MAJOR, (shelf.y + 0.9 * Math.sin(shelf.facing)) / R_TUBE, shelf.facing + Math.PI] as const,
  );
  await expect(page.locator('.hud-prompt')).toContainText(t('hud.openLostFound', { key: '' }).trim());
  await page.keyboard.press('KeyE');
  expect(await tick(page)).toBe('lostfound');
  const screen = page.locator('.screen.lostfound');
  await expect(screen.locator('.menu-title')).toHaveText(t('lf.title'));
  await expect(screen.locator('.lf-count')).toHaveText(t('lf.count', { n: '2', total: String(FINDS.length - 1) }));
  // what was picked up, by name, with its bonus; the rest as blank tags
  await expect(screen.locator(`[data-find="${A}"]`)).toHaveClass(/\btaken\b/);
  await expect(screen.locator(`[data-find="${A}"] .lf-name`)).toHaveText(t(`find.${FINDS[A].id}.name` as never));
  await expect(screen.locator(`[data-find="${A}"] .lf-bonus-line`)).toHaveText(findBonusText(A));
  await expect(screen.locator('.lf-tag.taken')).toHaveCount(2);
  await expect(screen.locator('.lf-bonus')).toHaveCount(2);
  await expect(screen.locator('.lf-tag.out .lf-name').first()).toHaveText('?');
  await expect(screen.locator('.lf-unlisted [data-find]')).toHaveCount(1);
  // Escape closes it
  await page.keyboard.press('Escape');
  await tick(page);
  expect((await state(page)).screen).toBe(null);
});

test('the dowsing fork: held on F, the tool card shows it, its gauge warms, points and measures, it ticks faster nearer and pins a find, and goes away on release', async ({ page }) => {
  await begin(page, own([ALL_CERTS, ['fork.unlock', 1]]));
  await tick(page, 0.3);
  // how to hold it, said once the hints the purchases brought have had their turn, with its key
  let said = '';
  for (let i = 0; i < 30 && said !== t('hint.fork', { key: 'F' }); i++) {
    await playOn(page, 0.5);
    said = (await page.locator('.hint.show').textContent().catch(() => '')) ?? '';
  }
  expect(said).toBe(t('hint.fork', { key: 'F' }));
  const gauge = page.locator('.hud-fork');
  await expect(gauge).not.toHaveClass(/\bshow\b/);
  // only find A can be felt: the others are marked as pinned
  await page.evaluate((keep) => {
    const h = window.__hts!;
    const n = (h.state().finds as number[]).length;
    for (let k = 0; k < n; k++) if (k !== keep) h.markFind(k);
  }, A);
  const [u, v] = await page.evaluate((k) => window.__hts!.findsView(k).lies!, A);
  const at = (d: number): Promise<void> =>
    page.evaluate(
      ([u, v, d, rm, rt]) => {
        const h = window.__hts!;
        h.teleport(u + d / (rm + rt * Math.sin(v)), v);
        h.lookAt(u, v);
        h.advance(0.1, 10);
      },
      [u, v, d, R_MAJOR, R_TUBE] as const,
    );
  await at(14);
  const card = page.locator('.hud-tool');
  const pictured = (icon: string): Promise<boolean> =>
    page.evaluate((svg) => {
      const d = document.createElement('div');
      d.innerHTML = svg;
      return document.querySelector('.hud-tool .tool-pic')!.innerHTML === d.innerHTML;
    }, icon);
  await expect(card.locator('.tool-name')).toHaveText(t('tool.tweezers.name'));
  expect(await pictured(TWEEZERS)).toBe(true);
  await page.keyboard.down('KeyF');
  await tick(page, 0.6);
  let st = await state(page);
  expect(st.fork.out).toBe(true);
  expect(st.fork.target).toBe(A);
  // the tool card shows the fork in place of the tweezers it put away: its name, its picture, what its key does
  await expect(card.locator('.tool-name')).toHaveText(t('tool.fork.name'));
  expect(await pictured(FORK)).toBe(true);
  await expect(card.locator('.tool-foot')).toHaveText(t('hud.foot.fork', { key: 'F' }));
  await expect(card.locator('.tool-foot .keycap')).toHaveText('F');
  await expect(gauge).toHaveClass(/\bshow\b/);
  await expect(gauge.locator('.fork-word')).toHaveText(t('fork.warm'));
  await expect(gauge.locator('.fork-seg.lit')).toHaveCount(3);
  // without the needle and the readout: no dial, no distance
  await expect(gauge.locator('.fork-dial')).toBeHidden();
  await expect(gauge.locator('.fork-dist')).toBeHidden();
  // it ticks, a few times a second this far out
  const far0 = (await sounds(page)).dowse ?? 0;
  await tick(page, 2);
  const far = ((await sounds(page)).dowse ?? 0) - far0;
  expect(far).toBeGreaterThanOrEqual(5);
  // nearer, warmer and faster
  await at(8);
  const near0 = (await sounds(page)).dowse ?? 0;
  await tick(page, 2);
  const near = ((await sounds(page)).dowse ?? 0) - near0;
  expect(near).toBeGreaterThan(far);
  await expect(gauge.locator('.fork-word')).toHaveText(t('fork.warmer'));
  // let go: put away, the gauge goes, and the card shows the tweezers in hand again
  await page.keyboard.up('KeyF');
  await tick(page, 0.3);
  expect((await state(page)).fork.out).toBe(false);
  await expect(gauge).not.toHaveClass(/\bshow\b/);
  await expect(card.locator('.tool-name')).toHaveText(t('tool.tweezers.name'));
  expect(await pictured(TWEEZERS)).toBe(true);
  await expect(card.locator('.tool-foot .keycap')).toHaveCount(0);

  // the needle and the readout (and a longer reach), bought at the Locker with the money for them, once
  // the share of the donut they wait for (opensAt) is clear: cleared first as the crew would, through the rules
  const upgrades = ['fork.range', 'fork.needle', 'fork.readout'];
  const cost = upgrades.reduce((sum, id) => sum + priceMc(CATALOG[CATALOG_INDEX.get(id)!], 1), 0);
  const goal = Math.ceil(Math.max(...upgrades.map((id) => CATALOG[CATALOG_INDEX.get(id)!].opensAt ?? 0)) * TOTAL_SPRINKLES);
  const locker = passProp('locker');
  await page.evaluate(
    ([ids, mc, goal, u, v]) => {
      const h = window.__hts!;
      const removed = h.state().removed as number;
      if (removed < goal) h.crewRemove(goal - removed);
      h.grant(mc);
      h.teleport(u, v);
      h.advance(0.1, 10);
      for (const id of ids) if (!h.command({ t: 'buy', item: id })) throw new Error('refused ' + id);
    },
    [upgrades, cost, goal, (locker.x + 0.9 * Math.cos(locker.facing)) / R_MAJOR, (locker.y + 0.9 * Math.sin(locker.facing)) / R_TUBE] as const,
  );
  await at(14);
  // turned a right angle to the left of it: the needle points right
  await page.evaluate(() => {
    const h = window.__hts!;
    const c = h.state().camera as { yaw: number; pitch: number };
    h.look(c.yaw + Math.PI / 2, c.pitch);
  });
  await page.keyboard.down('KeyF');
  await tick(page, 0.6);
  st = await state(page);
  expect(st.fork.bearing).toBeGreaterThan(1);
  await expect(gauge.locator('.fork-dial')).toBeVisible();
  await expect(gauge.locator('.fork-dist')).toHaveText(t('unit.m', { v: '14' }));
  // within six metres it is pinned: marked on the map, said so, and the fork feels for the next
  await at(4);
  await tick(page, 0.3);
  st = await state(page);
  expect(st.findMarks[A]).toBe(2);
  await expect(page.locator('.hint.show')).toHaveText(t('hud.pinned'));
  await expect(gauge.locator('.fork-word')).toHaveText(t('fork.none'));
  await page.keyboard.up('KeyF');
  await tick(page, 0.3);
  await expect(gauge).not.toHaveClass(/\bshow\b/);
});
