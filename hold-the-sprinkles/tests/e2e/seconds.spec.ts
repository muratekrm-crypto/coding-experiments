// Plaques, the Staff Party Fund and the Second Helping with real input
// (docs/SPEC.md, "Achievements", "Economy", "The ending"; M5). A plaque earned
// slides in on a brass card and goes up on the board at the Pass; Interact at
// the board opens the board of commendations, which says how each is earned.
// With the catalog bought out the spare wages are the Staff Party Fund: its
// decorations go up at the Pass, the confetti falls at the bell, and the
// receipt lists them with the plaques and the best time. From the receipt a
// Second Helping starts on a new donut, here with No Crew, bringing the plaques
// and the house rules along; the finished shift's time card offers one too.
// The hooks stage the reference shift and read the results; every choice the
// player makes is a real key press or click.

import type { Page } from '@playwright/test';
import { ACHIEVEMENTS } from '../../src/content/achievements.ts';
import { CATALOG } from '../../src/content/catalog.ts';
import { ENDING_SHOW } from '../../src/content/ending.ts';
import { FINDS } from '../../src/content/finds.ts';
import { PARTY, partyMc } from '../../src/content/party.ts';
import { passProp } from '../../src/content/pass.ts';
import { HOUSE_SEED } from '../../src/content/zones.ts';
import { tIn } from '../../src/i18n/index.ts';
import { CONFETTI_START } from '../../src/render/party.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';
import { BTN_USE, MODE_NO_CREW, TICK_HZ } from '../../src/sim/state.ts';
import { PLAQUE_CARD_SECONDS } from '../../src/ui/plaquecard.ts';
import { expect, fullDisk, test } from './fixtures.ts';
import { ALL_CERTS, LAST_ONE, PLUCK, own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page, the state and the renderer's own counts.
test.use({ paint: 'looked at' });

interface State {
  context: string;
  screen: string | null;
  removed: number;
  money: number;
  endTick: number;
  ending: number;
  mode: number;
  seed: number;
  ach: string[];
  achKept: string[];
  perks: string[];
  fundAt: number;
  party: number;
  levels: Record<string, number>;
}
interface Drawn {
  partyShown: number;
  plates: number;
  confetti: number;
  ballFromPass: number;
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
const drawn = (page: Page): Promise<Drawn> => page.evaluate(() => window.__hts!.render() as unknown as Drawn);
/** Frames of a tenth of a second (the clock is frozen). */
const tick = (page: Page, secs = 0.1): Promise<void> => page.evaluate((s) => window.__hts!.advance(s, 10), secs);
const t = (key: Parameters<typeof tIn>[1], params?: Parameters<typeof tIn>[2]): string => tIn('en', key, params);
const dialog = (page: Page) => page.locator('.dialog:not(.hidden)');

const PLAQUES = ACHIEVEMENTS.filter((a) => !a.badge).length;
const plaques = passProp('plaques');
/** The donut a Second Helping is laid on here (the test build reads it from the address). */
const SEED2 = 0x5eed_0002;

/** Stand `d` metres in front of the board of plaques, facing it. */
const atBoard = (page: Page, d: number): Promise<void> =>
  page.evaluate(
    ([x, y, f, d, rm, rt]) => {
      const h = window.__hts!;
      h.teleport((x + d * Math.cos(f)) / rm, (y + d * Math.sin(f)) / rt);
      h.look(f + Math.PI, 0.05);
      h.advance(0.2, 10);
    },
    [plaques.x, plaques.y, plaques.facing, d, R_MAJOR, R_TUBE] as const,
  );

/** Do the two boxes on screen keep apart from top to bottom (the cards slide in sideways, so their height is what counts)? */
const apart = (page: Page, a: string, b: string): Promise<boolean> =>
  page.evaluate(
    ([a, b]) => {
      const ra = document.querySelector(a)!.getBoundingClientRect();
      const rb = document.querySelector(b)!.getBoundingClientRect();
      return ra.top >= rb.bottom || rb.top >= ra.bottom;
    },
    [a, b] as const,
  );

test("a plaque's card and a find's tag hang clear of the rate panel and of each other", async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  // every zone certified and three crews hired: the rate panel opens a row for each, reaching down past where
  // a plaque's card usually hangs, and the purchases earn plaques
  await page.evaluate((code) => {
    const h = window.__hts!;
    h.freeze(true);
    new Function('h', code)(h);
  }, own([ALL_CERTS, ['crew.ants', 1], ['crew.bots', 1], ['crew.posts', 1]]));
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  await tick(page, 0.3);
  expect((await state(page)).ach).toEqual(expect.arrayContaining(['firstPurchase', 'ants', 'bots', 'posts']));
  await expect(page.locator('.hud-panel')).not.toHaveClass(/\bhidden\b/);
  await expect(page.locator('.hud-panel .panel-row')).toHaveCount(4);
  await expect(page.locator('.plaque-card')).toHaveClass(/\bshow\b/);
  // the panel opens a row for each: the card hangs in the column at the right under it, a gap below it
  // (0.6 rem; job M6-9 put the wages, the stars, the panel and the cards in one column)
  const at = await page.evaluate(() => ({
    card: document.querySelector<HTMLElement>('.plaque-card')!.getBoundingClientRect().top,
    panel: document.querySelector('.hud-panel')!.getBoundingClientRect().bottom,
  }));
  expect(at.card).toBeGreaterThanOrEqual(at.panel + 9);
  expect(await apart(page, '.plaque-card', '.hud-panel')).toBe(true);
  // the plaques have their turn
  await page.evaluate((secs) => {
    const h = window.__hts!;
    for (let i = 0; i < 8 && document.querySelector('.plaque-card.show'); i++) h.advance(secs, 1 / secs);
  }, PLAQUE_CARD_SECONDS + 0.5);
  await expect(page.locator('.plaque-card')).not.toHaveClass(/\bshow\b/);

  // the first find picked up by Interact: its tag and the plaque for it come together
  const k = FINDS.findIndex((f) => f.id === 'fortuneSlip');
  await page.evaluate(
    ([k, rm, rt]) => {
      const h = window.__hts!;
      h.uncoverFind(k);
      const [u, v] = h.findsView(k).lies!;
      h.teleport(u + 1 / (rm + rt * Math.sin(v)), v);
      h.lookAt(u, v);
      h.advance(0.2, 10);
    },
    [k, R_MAJOR, R_TUBE] as const,
  );
  await page.keyboard.press('KeyE');
  await tick(page, 0.1);
  expect((await state(page)).ach).toContain('firstFind');
  await expect(page.locator('.find-card')).toHaveClass(/\bshow\b/);
  await expect(page.locator('.plaque-card')).toHaveClass(/\bshow\b/);
  await expect(page.locator('.plaque-card .plaque-title')).toHaveText(t('ach.firstFind.name'));
  expect(await apart(page, '.plaque-card', '.find-card')).toBe(true);
  expect(await apart(page, '.plaque-card', '.hud-panel')).toBe(true);
  expect(await apart(page, '.find-card', '.hud-panel')).toBe(true);
});

test('a plaque goes up: its card, its plate on the board at the Pass, and the board of commendations opened and closed with Interact', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => window.__hts!.freeze(true));
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  expect((await state(page)).ach).toEqual([]);
  expect((await drawn(page)).plates).toBe(0);

  // the first sprinkle plucked
  await page.evaluate((use) => {
    const h = window.__hts!;
    for (let i = 0; i < 20 && (h.state().removed as number) === 0; i++) {
      const tg = h.nearestTarget();
      if (!tg) throw new Error('nothing within reach');
      h.look(tg.yaw, tg.pitch);
      h.play(22, { aimYaw: tg.yaw, aimPitch: tg.pitch, buttons: use }, 1 / 60);
    }
  }, BTN_USE);
  await tick(page, 0.3);
  expect((await state(page)).ach).toEqual(['firstPluck']);
  const card = page.locator('.plaque-card.show');
  await expect(card.locator('.plaque-title')).toHaveText(t('ach.firstPluck.name'));
  await expect(card.locator('.plaque-line')).toHaveText(t('ach.firstPluck.line'));
  await expect(card.locator('.plaque-kind')).toHaveText(t('hud.plaque'));
  // its plate is up on the board at the Pass
  expect((await drawn(page)).plates).toBe(1);
  // and the card goes again
  await tick(page, PLAQUE_CARD_SECONDS + 0.5);
  await expect(page.locator('.plaque-card.show')).toHaveCount(0);

  // at the board, Interact says what it opens, and opens it
  await atBoard(page, 0.6);
  await expect(page.locator('.hud-prompt')).toContainText(t('hud.openPlaques', { key: '' }).trim());
  await page.keyboard.press('KeyE');
  await tick(page, 0.1);
  expect((await state(page)).screen).toBe('plaques');
  const board = page.locator('.screen.plaques');
  await expect(board.locator('.plq-count')).toHaveText(t('plq.count', { n: 1, total: PLAQUES }));
  const up = board.locator('.plq-plate.earned');
  await expect(up).toHaveCount(1);
  await expect(up.locator('.plq-name')).toHaveText(t('ach.firstPluck.name'));
  await expect(up.locator('.plq-line')).toHaveText(t('ach.firstPluck.line'));
  await expect(up.locator('.plq-note')).toContainText(t('plq.at', { time: '@' }).split('@')[0].trim());
  // the rest say how they are earned, and keep their joke until then
  await expect(board.locator('.plq-plate.open')).toHaveCount(ACHIEVEMENTS.length - 1);
  await expect(board.locator('.plq-plate.open .plq-line')).toHaveCount(0);
  await expect(board.locator('.plq-plate.open .plq-how').first()).toHaveText(t('ach.firstPour.how'));
  await expect(board.locator('.plq-badges .plq-plate')).toHaveCount(2);

  // one earned while the board is open goes up on it
  const first = CATALOG[0].id;
  await page.evaluate((item) => {
    const h = window.__hts!;
    h.grant(1_000_000);
    if (!h.command({ t: 'buy', item })) throw new Error('purchase refused: ' + item);
  }, first);
  await tick(page, 0.2);
  expect((await state(page)).ach).toEqual(['firstPluck', 'firstPurchase']);
  await expect(board.locator('.plq-count')).toHaveText(t('plq.count', { n: 2, total: PLAQUES }));
  await expect(board.locator('.plq-plate.earned')).toHaveCount(2);

  // in Turkish
  await page.evaluate(() => window.__hts!.locale('tr'));
  await tick(page, 0.1);
  await expect(board.locator('.plq-count')).toHaveText(tIn('tr', 'plq.count', { n: 2, total: PLAQUES }));
  await expect(board.locator('.plq-plate.earned .plq-name').first()).toHaveText(tIn('tr', 'ach.firstPluck.name'));
  await page.evaluate(() => window.__hts!.locale('en'));
  await tick(page, 0.1);

  // Interact closes it again
  await page.keyboard.press('KeyE');
  await tick(page, 0.1);
  expect((await state(page)).screen).toBeNull();
});

test('the Staff Party Fund decorates the Pass and the ending, the receipt lists it with the plaques and the best time, and a Second Helping with No Crew starts from it on a new donut, the plaques and rules brought along', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto(`./?test=1&fresh&preset=test&seed2=${SEED2}`);
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => localStorage.removeItem('hts.best.v1'));
  await page.evaluate((code) => new Function('h', code)(window.__hts!), LAST_ONE);

  // the reference shift buys the catalog out before its last sprinkle: the fund is open
  const s0 = await state(page);
  expect(s0.fundAt).toBeGreaterThanOrEqual(0);
  expect(s0.ach).toEqual(expect.arrayContaining(['catalogOut', 'lastCall']));
  expect(s0.perks.length).toBeGreaterThan(0);
  // every decoration's money, granted at once: they all go up, and the board says what is next no more
  await page.evaluate((mc) => window.__hts!.grant(mc), partyMc(PARTY.length - 1));
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  await tick(page, 0.3);
  const s1 = await state(page);
  expect(s1.party).toBe(PARTY.length);
  expect(s1.ach).toContain('staffParty');
  await expect(page.locator('.money-label')).toHaveText(t('hud.fund'));
  await expect(page.locator('.money-fund')).toBeHidden();
  // every decoration is up at the Pass but the confetti, which is thrown at the bell
  const CONFETTI = PARTY.findIndex((p) => p.id === 'confetti');
  expect(CONFETTI).toBeGreaterThanOrEqual(0);
  let d = await drawn(page);
  expect(d.partyShown).toBe(PARTY.length - 1);
  expect(d.plates).toBe(s1.ach.length);
  expect(d.confetti).toBe(0);
  // the mirror ball hangs from the gantry over the Pass (2.4 m up, a few metres off the middle)
  expect(d.ballFromPass).toBeGreaterThan(3);
  expect(d.ballFromPass).toBeLessThan(4.5);

  // the last one plucked, and the bell rung with Interact
  await page.evaluate((code) => new Function('h', code)(window.__hts!), PLUCK);
  await page.keyboard.press('KeyE');
  await tick(page, 0.1);
  const rung = await state(page);
  expect(rung.endTick).toBeGreaterThan(0);
  expect(rung.ach).toEqual(expect.arrayContaining(['bell']));
  await tick(page, CONFETTI_START + 0.3);
  d = await drawn(page);
  expect(d.confetti).toBe(1);
  expect(d.partyShown).toBe(PARTY.length - 1);

  // the receipt: the fund's decorations, the plaques up, and this shift's time as the best of its kind
  await tick(page, ENDING_SHOW.receipt + 0.2 - (await state(page)).ending);
  expect((await state(page)).screen).toBe('ending');
  const paper = page.locator('.ending-paper');
  await expect(paper.locator('.receipt-party')).toHaveCount(PARTY.length);
  await expect(paper).toContainText(t('party.mirrorBall.name'));
  const held = rung.ach.filter((id) => !ACHIEVEMENTS.find((a) => a.id === id)!.badge).length;
  await expect(paper.locator('.receipt-row', { hasText: t('receipt.plaquesHeld') }).locator('.receipt-value')).toHaveText(t('receipt.plaquesValue', { n: held, total: PLAQUES }));
  await expect(paper.locator('.receipt-row', { hasText: t('receipt.best') })).toHaveCount(1);
  await expect(paper).toContainText(t('receipt.bestMine'));
  const best = await page.evaluate(() => localStorage.getItem('hts.best.v1'));
  expect(JSON.parse(best!)[0]).toBe(rung.endTick);
  expect(rung.endTick / TICK_HZ).toBeGreaterThan(3600);

  // a Second Helping from the receipt: the shift is saved and left, and the title asks what to serve and which kind
  const seconds = page.locator('.ending-seconds');
  await expect(seconds).toBeVisible();
  await expect(seconds).toHaveText(t('receipt.seconds'));
  // (with the disk full the finished shift is not left without asking: Cancel stays, on the break card)
  await fullDisk(page, true);
  await seconds.click();
  await expect(dialog(page)).toContainText(t('dlg.unsavedFull'));
  await page.click('.dialog-btn[data-answer="cancel"]');
  await page.waitForFunction(() => window.__hts!.state().overlay === 'resume');
  expect(await page.evaluate(() => [window.__hts!.mode(), window.__hts!.slot(), window.__hts!.state().endTick])).toEqual(['play', 1, rung.endTick]);
  await fullDisk(page, false);
  await page.evaluate(() => window.__hts!.screen('ending'));
  await seconds.click();
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page)).toContainText(t('dlg.seconds'));
  await expect(dialog(page)).toContainText(t('dlg.secondsPlate'));
  expect(await page.evaluate(() => window.__hts!.mode())).toBe('title');
  await page.click('.dialog-btn[data-answer="donut"]');
  await expect(dialog(page)).toContainText(t('dlg.secondsNoCrew'));
  await page.click('.dialog-btn[data-answer="noCrew"]');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  // it went into the first empty slot; the finished shift stays in its own
  expect(await page.evaluate(() => window.__hts!.slot())).toBe(2);
  const n = await state(page);
  expect(n.mode).toBe(MODE_NO_CREW);
  expect(n.seed).toBe(SEED2);
  expect(n.seed).not.toBe(HOUSE_SEED);
  expect([n.removed, n.money, n.endTick, n.fundAt, n.party]).toEqual([0, 0, -1, -1, 0]);
  expect(n.levels).toEqual({});
  // the plaques come along as kept, the badges are still to come, and so do the house rules
  expect([...n.achKept].sort()).toEqual([...rung.ach].sort());
  expect(n.perks).toEqual(rung.perks);
  // the plates are up at the Pass from the start; the decorations are not
  await tick(page, 0.2);
  d = await drawn(page);
  expect(d.plates).toBe(rung.ach.length);
  expect(d.partyShown).toBe(0);
  // no crew in the catalog
  await page.evaluate(() => window.__hts!.screen('catalog'));
  await tick(page, 0.1);
  await expect(page.locator('.screen.catalog .menu-tab[data-branch="crew"]')).toBeHidden();
  await page.keyboard.press('Escape');
  await tick(page, 0.1);
  // closed by Escape: the click-to-resume prompt, which a click takes away
  expect((await page.evaluate(() => window.__hts!.state().overlay)) as string).toBe('prompt');
  await page.click('.overlay');
  await page.waitForFunction(() => window.__hts!.state().context === 'play');

  // back at the title: the finished shift's card says when it ended and offers another Second Helping;
  // the new one's card says what kind of shift it is
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__hts!.state().overlay === 'resume');
  await page.click('.overlay-action[data-pause="leave"]');
  await page.waitForFunction(() => window.__hts!.mode() === 'title');
  const card1 = page.locator('.timecard[data-slot="1"]');
  const card2 = page.locator('.timecard[data-slot="2"]');
  await expect(card1.locator('.tc-line.finished')).toHaveCount(1);
  await expect(card2.locator('.tc-stamp.mode')).toHaveText(t('mode.noCrew'));
  const again = card1.locator('button[data-action="seconds"]');
  await expect(again).toHaveText(t('card.seconds'));
  await again.click();
  await expect(dialog(page)).toContainText(t('dlg.seconds'));
  await page.click('.dialog-btn[data-answer="cancel"]');
  await expect(dialog(page)).toBeHidden();
  expect(await page.evaluate(() => window.__hts!.mode())).toBe('title');
});
