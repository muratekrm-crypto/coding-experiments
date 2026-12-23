// Milestones, Gold Stars and house rules in the browser (docs/SPEC.md,
// "Milestones", "Gold Stars and perks" and the feedback table; M4). A
// milestone gets its ceremony: the counter's wheels flip with an overshoot and
// the number on them never goes above the one before nor below the count, a
// ticket banner drops under the counter, the fanfare plays and the world holds
// still for 80 ms; one within a minute of the last gets only the flourish on
// the counter. The first star brings the stars tag beside the wages and a hint
// about the chalkboard. Interact at the chalkboard opens the house rules; a
// click or Enter takes a rule, a click puts it back for all its stars, and
// Interact or Escape closes it. The hooks stage the sprinkles removed; the
// keys and clicks are real.

import type { Page } from '@playwright/test';
import { passProp } from '../../src/content/pass.ts';
import { PERKS } from '../../src/content/perks.ts';
import { fmtInt, t } from '../../src/i18n/index.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';
import { expect, test } from './fixtures.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page and the state.
test.use({ paint: 'looked at' });

interface State {
  tick: number;
  context: string;
  screen: string | null;
  stars: { free: number; earned: number };
  perks: string[];
  milestones: number;
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
const sounds = (page: Page): Promise<Record<string, number>> => page.evaluate(() => window.__hts!.feedback().sounds as Record<string, number>);
const remaining = (page: Page): Promise<number> => page.evaluate(() => window.__hts!.state().remaining as number);

/** Play on for a while (the clock is frozen), at `fps` frames a second; then the open screen. */
const tick = (page: Page, secs = 0.1, fps = 10): Promise<string | null> =>
  page.evaluate(
    ([s, f]) => {
      window.__hts!.advance(s, f);
      return window.__hts!.openScreen();
    },
    [secs, fps] as const,
  );

async function backToPlay(page: Page): Promise<void> {
  if ((await state(page)).context !== 'play') await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
}

interface Wheels {
  /** Where the leftmost wheel stands (its strip's transform), frame by frame. */
  left: string[];
  /** The number read from the wheels, each at its nearest digit, frame by frame. */
  reads: number[];
}

/**
 * The counter's wheels, frame by frame, for `secs` (40 frames a second, one every 25 ms): where the
 * leftmost stands, and the number read from all eight (each strip's offset in digits, rounded).
 */
const watchWheels = (page: Page, secs: number): Promise<Wheels> =>
  page.evaluate((s) => {
    const h = window.__hts!;
    const strips = [...document.querySelectorAll<HTMLElement>('.wheels .wheel .wheel-strip')];
    const out: Wheels = { left: [], reads: [] };
    for (let i = 0; i < Math.round(s * 40); i++) {
      // (the page's own pieces move on every frame; the picture of the world, most of a frame's cost here, is not needed)
      h.advance(1 / 40, 40, { drawEvery: 1e9 });
      out.left.push(strips[0].style.transform);
      // translateY(-(m + 1) * 1.12em) shows digit m mod 10
      out.reads.push(strips.reduce((v, st) => v * 10 + (Math.round(-parseFloat(st.style.transform.slice(11)) / 1.12 - 1) % 10), 0));
    }
    return out;
  }, secs);

/** The number on the wheels only went down from `before`, and never below `count`. */
function honest(reads: number[], before: number, count: number): void {
  let prev = before;
  for (const r of reads) {
    expect(r, `${r} after ${prev}`).toBeLessThanOrEqual(prev);
    expect(r).toBeGreaterThanOrEqual(count);
    prev = r;
  }
}

/** Play on through the game's own ticks and draw once at the end: a wait that costs one frame, not hundreds. */
const playOn = (page: Page, secs: number): Promise<void> => page.evaluate((s) => window.__hts!.play(Math.round(s * 60), {}, s), secs);

test('milestones and house rules: the banner, fanfare and hit-pause, a flourish within a minute, the stars tag, the chalkboard', async ({ page }) => {
  // 3.6 minutes of its 4 in the M6 exit's first verify, beside a second worker (2026-12-22): about twice that (D438)
  test.setTimeout(480_000);
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => window.__hts!.freeze(true));
  await page.click('.overlay');
  await backToPlay(page);
  await tick(page, 0.3);
  expect((await state(page)).stars.earned).toBe(0);
  await expect(page.locator('.hud-stars')).toBeHidden();
  await expect(page.locator('.hud-banner')).toBeHidden();

  // --- the first milestone: the whole ceremony ------------------------------------------------
  const rest = await page.evaluate(() => document.querySelector<HTMLElement>('.wheels .wheel .wheel-strip')!.style.transform);
  const before = await remaining(page);
  const t0 = await page.evaluate(() => {
    const h = window.__hts!;
    h.crewRemove(1000);
    // one frame: the tick that passes 1,000 removed
    h.advance(1 / 60, 60);
    return h.state().tick as number;
  });
  let st = await state(page);
  expect(st.milestones).toBe(1);
  expect(st.stars).toEqual({ free: 1, earned: 1 });
  // the hit-pause: for the next 80 ms the world holds still, then it runs on
  expect(await page.evaluate(() => (window.__hts!.advance(0.05, 60), window.__hts!.state().tick))).toBe(t0);
  expect(await page.evaluate(() => (window.__hts!.advance(0.1, 60), window.__hts!.state().tick))).toBeGreaterThan(t0);
  expect((await sounds(page)).fanfare).toBe(1);
  // the ticket banner under the counter: what was passed, its line, the star it paid
  const banner = page.locator('.hud-banner');
  await expect(banner).toBeVisible();
  await expect(banner).toHaveAttribute('role', 'status');
  await expect(banner.locator('.banner-kind')).toHaveText(t('milestone.head'));
  await expect(banner.locator('.banner-title')).toHaveText(t('milestone.removed', { n: fmtInt(1000) }));
  await expect(banner.locator('.banner-line')).toHaveText(t('milestone.line.ladder.1000'));
  await expect(banner.locator('.banner-stars')).toHaveText('+1');
  const look = await banner.evaluate((e) => {
    const cs = getComputedStyle(e);
    return { bg: cs.backgroundColor, font: cs.fontFamily, mask: cs.maskImage };
  });
  const [r, g, b] = (look.bg.match(/\d+/g) ?? []).map(Number);
  expect(g > r && g > b && r > 180, `guest-check green, not ${look.bg}`).toBe(true);
  expect(look.font).toContain('IBM Plex Mono');
  expect(look.mask).toContain('conic-gradient');
  // the first star: the tag beside the wages with its pop, and the hint about the chalkboard, below the banner
  await expect(page.locator('.hud-stars')).toBeVisible();
  await expect(page.locator('.hud-stars .stars-value')).toHaveText('1');
  await expect(page.locator('.stars-pop.show')).toHaveText('+1');
  await expect(page.locator('.hint.show')).toHaveText(t('hint.firstStar'));
  const [bb, hb] = await Promise.all([banner.boundingBox(), page.locator('.hint').boundingBox()]);
  expect(hb!.y).toBeGreaterThanOrEqual(bb!.y + bb!.height);
  // the counter's wheels flip: the leftmost one, whose digit did not change, kicks toward the next digit,
  // springs back past its own and lands where it was (it starts a quarter of a second after the last
  // digit); the number on the wheels, read every 25 ms, only goes down to the count
  const count = await remaining(page);
  expect(count).toBeLessThanOrEqual(before - 1000);
  const turns = await watchWheels(page, 1.5);
  expect(new Set(turns.left).size).toBeGreaterThan(4);
  expect(turns.left[turns.left.length - 1]).toBe(rest);
  expect(await remaining(page)).toBe(count);
  honest(turns.reads, before, count);
  expect(turns.reads[turns.reads.length - 1]).toBe(count);
  // the banner goes after a few seconds
  await playOn(page, 4.5);
  await expect(banner).toBeHidden();

  // --- a second one within a minute: only the flourish ----------------------------------------
  const t1 = await page.evaluate(() => {
    const h = window.__hts!;
    h.crewRemove(1000);
    h.advance(1 / 60, 60);
    return h.state().tick as number;
  });
  st = await state(page);
  expect(st.milestones).toBe(2);
  expect(st.stars.free).toBe(2);
  // no hit-pause, no banner, no fanfare: the counter's ratchet
  expect(await page.evaluate(() => (window.__hts!.advance(0.05, 60), window.__hts!.state().tick))).toBe(t1 + 3);
  const after = await sounds(page);
  expect(after.fanfare).toBe(1);
  expect(after.ratchet).toBe(1);
  await expect(banner).toBeHidden();
  const count2 = await remaining(page);
  const spun = await watchWheels(page, 1.5);
  expect(new Set(spun.left).size).toBeGreaterThan(4);
  expect(await remaining(page)).toBe(count2);
  honest(spun.reads, count, count2);
  expect(spun.reads[spun.reads.length - 1]).toBe(count2);
  await expect(page.locator('.hud-stars .stars-value')).toHaveText('2');

  // --- a minute later the whole ceremony again, now with reduced motion: no hit-pause, a fade, a glow ---
  await playOn(page, 61);
  // switched on in the same frame as the milestone: the whole ceremony follows the one reading
  const t2 = await page.evaluate(() => {
    const h = window.__hts!;
    h.settings({ reducedMotion: true });
    h.crewRemove(3000);
    h.advance(1 / 60, 60);
    return h.state().tick as number;
  });
  expect(await page.evaluate(() => (window.__hts!.advance(0.05, 60), window.__hts!.state().tick))).toBe(t2 + 3);
  st = await state(page);
  expect(st.milestones).toBe(3);
  expect(st.stars.free).toBe(3);
  expect((await sounds(page)).fanfare).toBe(2);
  await expect(banner).toBeVisible();
  await expect(banner.locator('.banner-title')).toHaveText(t('milestone.removed', { n: fmtInt(5000) }));
  expect(await banner.evaluate((e) => getComputedStyle(e).animationName)).toBe('banner-fade');
  await expect(page.locator('.wheels')).toHaveClass(/\bglow\b/);
  expect(new Set((await watchWheels(page, 0.5)).left)).toEqual(new Set([rest]));
  await page.evaluate(() => window.__hts!.settings({ reducedMotion: false }));
  await playOn(page, 5);

  // --- a fourth milestone (10,000 removed; only a flourish, this soon after the third) pays a fourth
  // star: the cheapest rule, free to take from the start, costs four (it cost three until M5a)
  const cheapest = Math.min(...PERKS.filter((p) => !p.needs && !p.planned).map((p) => p.price));
  expect(cheapest).toBe(4);
  expect(PERKS.find((p) => p.id === 'swapAnytime')!.price).toBe(cheapest);
  await page.evaluate(() => {
    const h = window.__hts!;
    h.crewRemove(5000);
    h.advance(1 / 60, 60);
  });
  await playOn(page, 2);
  st = await state(page);
  expect(st.milestones).toBe(4);
  expect(st.stars.free).toBe(4);

  // --- the chalkboard -----------------------------------------------------------------------------
  // in front of it, Interact offers the house rules and opens them
  const board = passProp('board');
  await page.evaluate(
    ([u, v, yaw]) => {
      const h = window.__hts!;
      h.teleport(u, v);
      h.look(yaw, -0.2);
      h.advance(0.3, 10);
    },
    [(board.x + 0.9 * Math.cos(board.facing)) / R_MAJOR, (board.y + 0.9 * Math.sin(board.facing)) / R_TUBE, board.facing + Math.PI] as const,
  );
  await expect(page.locator('.hud-prompt')).toContainText(t('hud.openPerks', { key: '' }).trim());
  await page.keyboard.press('KeyE');
  expect(await tick(page)).toBe('perks');
  const screen = page.locator('.screen.perks');
  await expect(screen.locator('.menu-title')).toHaveText(t('perks.title'));
  await expect(screen.locator('.perks-free')).toHaveText(t('perks.free', { n: fmtInt(4) }));
  await expect(screen.locator('.perks-earned')).toHaveText(t('perks.earned', { n: '4', m: '4', z: '0', t: '0', f: '0' }));
  // nothing in force yet; four stars buy the cheapest rule, the dearer ones say so, the later ones what they come with
  await expect(screen.locator('.perk-card.held')).toHaveCount(0);
  const take = screen.locator('[data-perk="swapAnytime"]');
  await expect(take).toHaveText(t('perks.take'));
  await expect(take).toBeEnabled();
  await expect(screen.locator('[data-perk="colourChain"]')).toHaveText(t('perks.short'));
  await expect(screen.locator('[data-perk="colourChain"]')).toBeDisabled();
  await expect(screen.locator('[data-perk="nightShift"]')).toHaveText(t('perks.locked', { what: t('cat.crew.ants.name') }));
  // a click takes it: in force, framed in butter, the stars spent, chalk on the board
  await take.click();
  await tick(page);
  st = await state(page);
  expect(st.perks).toEqual(['swapAnytime']);
  expect(st.stars.free).toBe(0);
  expect((await sounds(page)).chalk).toBe(1);
  const held = screen.locator('.perk-card.held');
  await expect(held).toHaveCount(1);
  await expect(held.locator('.perk-name')).toHaveText(t('perk.swapAnytime.name'));
  await expect(held.locator('.perk-btn')).toHaveText(t('perks.putBack'));
  await expect(page.locator('.hud-stars .stars-value')).toHaveText('0');
  // put back: every star comes back, the eraser
  await held.locator('.perk-btn').click();
  await tick(page);
  st = await state(page);
  expect(st.perks).toEqual([]);
  expect(st.stars.free).toBe(4);
  expect((await sounds(page)).erase).toBe(1);
  // Interact closes it again, straight back to play
  await page.keyboard.press('KeyE');
  expect(await tick(page)).toBeNull();
  await backToPlay(page);

  // from the keyboard alone: the focus starts on the one rule that can be taken, Enter takes it, Escape closes
  await page.keyboard.press('KeyE');
  expect(await tick(page)).toBe('perks');
  await expect(screen.locator('[data-perk="swapAnytime"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await tick(page);
  expect((await state(page)).perks).toEqual(['swapAnytime']);
  await page.keyboard.press('Escape');
  expect(await tick(page)).toBeNull();
  await backToPlay(page);

  // away from the Pass nothing can be taken or put back: the screen says where
  await page.evaluate(
    ([u, v]) => {
      const h = window.__hts!;
      h.teleport(u, v);
      h.screen('perks');
      h.advance(0.2, 10);
    },
    [30 / R_MAJOR, 0.5 / R_TUBE] as const,
  );
  await expect(screen.locator('[data-perk="swapAnytime"]')).toHaveText(t('perks.notAtPass'));
  await expect(screen.locator('[data-perk="swapAnytime"]')).toBeDisabled();
  await page.keyboard.press('Escape');
  expect(await tick(page)).toBeNull();
});
