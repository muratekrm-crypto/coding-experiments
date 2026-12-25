// The second order by hand (docs/SPEC.md, "Stretch goals": "one everything bagel, hold everything"; src/content/plates.ts):
// from a finished donut's card to the bagel begun, its ticket printed, a seed plucked, the page closed and opened again
// and the shift gone on with from its card; what is written in a dozen places, in English and in Turkish; then a donut in
// another slot with the donut's words; the bagel's ending to its receipt; and the same order given with the gamepad.
// The hooks stage the finished shifts, stop the clock and read; every choice is a real click, key or button.
//
// The lettering of the world is drawn on canvases, which no page text shows: what is typed on them is written down as
// it is drawn (`typed`).

import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { ENDING_SHOW } from '../../src/content/ending.ts';
import { PLATE_BAGEL, PLATE_DONUT } from '../../src/content/plates.ts';
import { TOPPINGS } from '../../src/content/toppings.ts';
import { pieceNameKey, tIn, type Params, type StrKey } from '../../src/i18n/index.ts';
import { TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { MODE_NO_CREW, MODE_SECONDS } from '../../src/sim/state.ts';
import { expect, test } from './fixtures.ts';
import { PAD, padPress, padWake, plugInPad } from './pad.ts';
import { LAST_ONE, PLUCK } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page, the state and the lettering.
test.use({ paint: 'looked at' });

/** Where its pictures go, if they are wanted (HTS_ORDER_SHOTS=<dir>). */
const SHOTS = process.env.HTS_ORDER_SHOTS ?? '';

type Lang = 'en' | 'tr';
interface St {
  context: string;
  overlay: string;
  screen: string | null;
  removed: number;
  mode: number;
  plate: number;
  tick: number;
  endTick: number;
  ending: number;
}
type Typing = Window & { __typed?: string[] };

const state = (page: Page): Promise<St> => page.evaluate(() => window.__hts!.state() as unknown as St);
/** Frames of a tenth of a second (the clock is frozen), only the last drawn. */
const tick = (page: Page, secs = 0.1): Promise<void> => page.evaluate((s) => window.__hts!.advance(s, 10, { drawEvery: 1e9 }), secs);
const stage = (page: Page, code: string): Promise<void> => page.evaluate((c) => void new Function('h', c)(window.__hts!), code);
const dialog = (page: Page) => page.locator('.title-screen .dialog:not(.hidden)');
const card = (page: Page, slot: number) => page.locator(`.timecard[data-slot="${slot}"]`);
/** The map's word for cleaned ground, there whether or not the map is open: the plate on screen's. */
const legend = (page: Page) => page.locator('.screen.map [data-key="map.legend.clean"]');
/** What a card says was ordered: after the time on shift. */
const order = (page: Page, slot: number) => card(page, slot).locator('.tc-line.shift dd');

/** In the page, before it loads: every line typed on a canvas is written down. */
function writeDown(): void {
  const w = window as Typing;
  w.__typed = [];
  for (const proto of [CanvasRenderingContext2D.prototype, OffscreenCanvasRenderingContext2D.prototype]) {
    const type = proto.fillText;
    proto.fillText = function (this: typeof proto, text: string, ...at: [number, number, number?]) {
      w.__typed!.push(text);
      return (type as (t: string, ...a: unknown[]) => void).call(this, text, ...at);
    } as typeof proto.fillText;
  }
}
/** What has been typed on canvases since the last time this was asked. */
const typed = (page: Page): Promise<string[]> => page.evaluate(() => (window as Typing).__typed?.splice(0) ?? []);

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.evaluate(() => window.__hts!.draw());
  await page.screenshot({ path: `${SHOTS}/${name}.jpg`, type: 'jpeg', quality: 85 });
}

/** A shift on `plate`, its last sprinkle plucked and its bell rung with the real key, kept in slot 1. */
async function finished(page: Page, plate: number): Promise<void> {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await stage(page, `${LAST_ONE} h.plate(${plate});`);
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  await stage(page, PLUCK);
  await typed(page);
  await page.keyboard.press('KeyE');
  await tick(page);
  expect((await state(page)).endTick).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__hts!.save())).toBe(true);
}

/** The title of a page that keeps its saves, as it is opened. */
async function openTitle(page: Page): Promise<void> {
  await page.goto('./?test=1&coldopen&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
  await page.evaluate(() => window.__hts!.freeze(true));
}

const playing = (page: Page) => page.waitForFunction(() => window.__hts!.mode() === 'play');

/** The break card by Escape, then one of its buttons. */
async function fromBreak(page: Page, button: string): Promise<void> {
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await state(page)).overlay).toBe('resume');
  await page.click(`.overlay-action[data-pause="${button}"]`);
}

/** Leave the shift for the title. */
async function leave(page: Page): Promise<void> {
  await fromBreak(page, 'leave');
  await page.waitForFunction(() => window.__hts!.mode() === 'title');
}

/** Back at work, whatever a screen or a page just opened put up (the shell refuses the pointer, so a click asks for it). */
async function atWork(page: Page): Promise<void> {
  await tick(page);
  if ((await state(page)).overlay !== 'none') await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
}

/** The nearest sprinkle looked at: its name by the reticle, then one plucked with the mouse. */
async function pluck(page: Page, lang: Lang, plate: number): Promise<void> {
  await stage(page, `const g = h.nearestTarget(); if (!g) throw new Error('none in reach'); h.look(g.yaw, g.pitch);`);
  await tick(page, 0.6);
  const name = page.locator('.reticle-name.show');
  const names = TOPPINGS[0].variants.map((_, v) => tIn(lang, pieceNameKey(0, v, plate)));
  await expect(name).toBeVisible();
  expect(names).toContain(await name.textContent());
  const { removed } = await state(page);
  await page.mouse.down();
  await tick(page, 0.2);
  await page.mouse.up();
  await tick(page);
  expect((await state(page)).removed).toBeGreaterThan(removed);
}

/** What stands in a dozen places at the start of a shift, opened as a player opens them, is the plate's wording in this language. */
async function readAround(page: Page, lang: Lang, plate: number): Promise<void> {
  const say = (key: StrKey, params?: Params): string => tIn(lang, key, params, plate);
  const other = plate === PLATE_BAGEL ? PLATE_DONUT : PLATE_BAGEL;
  const reads = async (sel: string, key: StrKey, params?: Params): Promise<void> => {
    await expect(page.locator(sel).filter({ hasText: say(key, params) }).first(), `${lang} ${key}`).toBeAttached();
    // (a line both plates share would prove nothing)
    expect(say(key, params), key).not.toBe(tIn(lang, key, params, other));
  };
  const open = async (key: string, screen: string): Promise<void> => {
    await atWork(page);
    await page.keyboard.press(key);
    await expect.poll(async () => (await state(page)).screen).toBe(screen);
    await tick(page);
  };
  const close = async (): Promise<void> => {
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await state(page)).screen).toBeNull();
  };
  await open('Tab', 'catalog');
  await reads('.screen.catalog .cat-flavour', 'cat.scraper.unlock.flavour');
  await reads('.screen.catalog .cat-desc', 'cat.legs.permits.desc');
  await reads('.screen.catalog .cat-desc', 'cat.crew.flies.desc');
  await close();
  await open('KeyM', 'map');
  await reads('.screen.map .map-legend-row', 'map.legend.clean');
  await close();
  await open('KeyT', 'tickets');
  await reads('.screen.tickets .card-note', 'ticket.tut.pluck.note');
  if (lang === 'en') await shot(page, `tickets-${plate}`);
  await close();
  await open('KeyH', 'handbook');
  await page.locator('.screen.handbook button', { hasText: say('hb.job.title') }).click();
  await tick(page);
  await reads('.screen.handbook .hb-line, .screen.handbook .hb-rule', 'hb.job.l1', { total: lang === 'en' ? '31,415,926' : '31.415.926' });
  await reads('.screen.handbook .hb-line, .screen.handbook .hb-rule', 'hb.job.l5');
  await shot(page, `rule4-${plate}-${lang}`);
  await page.locator('.screen.handbook button', { hasText: say('hb.contract.title') }).click();
  await tick(page);
  await reads('.screen.handbook .hb-line, .screen.handbook .hb-rule', 'hb.contract.l1');
  await close();
  // (the chalkboard and the shelf stand by the Pass; opened here by the hooks)
  for (const [screen, sel, key] of [
    ['perks', '.perk-name', 'perk.glazeSkate.name'],
    ['lostfound', '.lf-sub', 'lf.sub'],
  ] as const) {
    await atWork(page);
    await page.evaluate((s) => window.__hts!.screen(s), screen);
    await tick(page);
    await reads(`.screen.${screen} ${sel}`, key);
    await close();
  }
  await atWork(page);
}

test('the everything bagel by hand: ordered from a finished donut, its ticket printed, a seed plucked, the page opened again and the shift gone on with; its words in English and Turkish; and a donut beside it with the donut\'s', async ({ page }) => {
  test.setTimeout(600_000);
  await page.addInitScript(writeDown);
  await finished(page, PLATE_DONUT);
  await openTitle(page);
  await expect(order(page, 1)).toHaveText(/ · Donut$/);

  // from its card: what to serve, with the keyboard; then with the crew
  await card(page, 1).locator('button[data-action="seconds"]').click();
  await expect(dialog(page).locator('.dialog-lines p')).toHaveText([tIn('en', 'dlg.seconds'), tIn('en', 'dlg.secondsPlate')]);
  await expect(dialog(page).locator('.dialog-btn')).toHaveText(['Donut', 'Everything bagel', 'Cancel']);
  await expect(dialog(page).locator('[data-answer="donut"]')).toBeFocused();
  await shot(page, 'order');
  await page.keyboard.press('Tab');
  await expect(dialog(page).locator('[data-answer="bagel"]')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog(page).locator('.dialog-lines p')).toHaveText([tIn('en', 'dlg.secondsNoCrew')]);
  await expect(dialog(page).locator('.dialog-btn')).toHaveText(['With the crew', 'With No Crew', 'Cancel']);
  await typed(page);
  await dialog(page).locator('[data-answer="seconds"]').click();
  await playing(page);
  expect(await page.evaluate(() => window.__hts!.slot())).toBe(2);
  expect((await state(page)).mode).toBe(MODE_SECONDS);

  // the cold open prints the brief's order, and stamps it
  await tick(page, 3.4);
  const docket = await typed(page);
  for (const line of ['TABLE 7', '1 EVERYTHING BAGEL', 'HOLD EVERYTHING', 'NOTHING HELD', 'END OF SCHMEAR']) expect(docket, line).toContain(line);
  for (const line of ['1 DONUT, GLAZED', 'HOLD THE SPRINKLES']) expect(docket.slice(docket.lastIndexOf('1 EVERYTHING BAGEL')), line).not.toContain(line);
  await shot(page, 'ticket');
  await page.keyboard.press('Space');
  await atWork(page);
  await pluck(page, 'en', PLATE_BAGEL);
  await shot(page, 'work');
  await readAround(page, 'en', PLATE_BAGEL);

  // left: the title has the donut's words again, and the card says what the slot holds
  await leave(page);
  await expect(legend(page)).toHaveText(tIn('en', 'map.legend.clean', undefined, PLATE_DONUT));
  await expect(order(page, 2)).toHaveText(/ · Bagel$/);
  await expect(card(page, 2).locator('.tc-stamp.mode')).toHaveText(tIn('en', 'mode.seconds'));
  const before = await page.evaluate(() => window.__hts!.cards()[1]);

  // the page closed and opened again: the same card, a bagel behind it (a whole one: its own seeds are laid when the
  // shift is opened), the title's words, and on with the shift from it
  await openTitle(page);
  await expect.poll(async () => (await state(page)).plate).toBe(PLATE_BAGEL);
  await expect(legend(page)).toHaveText(tIn('en', 'map.legend.clean', undefined, PLATE_DONUT));
  await expect(order(page, 2)).toHaveText(/ · Bagel$/);
  await expect(order(page, 1)).toHaveText(/ · Donut$/);
  expect(await page.evaluate(() => window.__hts!.cards()[1])).toEqual(before);
  await shot(page, 'cards');
  await page.click('.title-btn.continue');
  await playing(page);
  expect(await page.evaluate(() => window.__hts!.slot())).toBe(2);
  await atWork(page);
  expect((await state(page)).removed).toBeGreaterThan(0);
  await pluck(page, 'en', PLATE_BAGEL);

  // in Turkish, chosen in the settings: the same places, and the signs of the world with them
  await fromBreak(page, 'settings');
  await typed(page);
  await page.click('#set-language [data-value="tr"]');
  await expect(page.locator('.settings .menu-title')).toHaveText(tIn('tr', 'set.title'));
  await tick(page);
  const signs = await typed(page);
  for (const line of ['1 HER ŞEYLİ BAGEL', 'HİÇBİR ŞEYSİZ', 'KREM PEYNİRİN SONU']) expect(signs, line).toContain(line);
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await state(page)).overlay).toBe('resume');
  await page.click('.overlay .btn');
  await readAround(page, 'tr', PLATE_BAGEL);
  await pluck(page, 'tr', PLATE_BAGEL);
  await leave(page);
  await expect(order(page, 2)).toHaveText(/ · Bagel$/);
  await card(page, 2).locator('button[data-action="clear"]').click();
  await expect(dialog(page)).toContainText('Her şeyli bagel');
  await dialog(page).locator('[data-answer="cancel"]').click();

  // a new shift goes in the third slot: a donut, in the donut's words, in both languages
  await typed(page);
  await page.click('.title-btn.new');
  await playing(page);
  expect(await page.evaluate(() => window.__hts!.slot())).toBe(3);
  await tick(page, 3.4);
  const donut = await typed(page);
  for (const line of ['1 DONUT', 'SADE OLSUN', 'SADE OLMADI']) expect(donut, line).toContain(line);
  expect(donut).not.toContain('1 HER ŞEYLİ BAGEL');
  await page.keyboard.press('Space');
  await atWork(page);
  await pluck(page, 'tr', PLATE_DONUT);
  await readAround(page, 'tr', PLATE_DONUT);
  await fromBreak(page, 'settings');
  await page.click('#set-language [data-value="en"]');
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await state(page)).overlay).toBe('resume');
  await page.click('.overlay .btn');
  await readAround(page, 'en', PLATE_DONUT);
  await leave(page);
  await expect(order(page, 3)).toHaveText(/ · Donut$/);
});

test('the bagel\'s ending: the bell, the last ticket with its own line, the receipt in the bagel\'s words, and both orders offered after it', async ({ page }) => {
  test.setTimeout(400_000);
  await page.addInitScript(writeDown);
  await finished(page, PLATE_BAGEL);
  await tick(page, ENDING_SHOW.receipt + 0.3 - (await state(page)).ending);
  expect((await state(page)).screen).toBe('ending');
  // the last ticket is typed on the check that prints before the receipt
  const last = (await typed(page)).join(' ');
  expect(last).toContain('I think I ordered');
  expect(last).not.toContain('sprinkles on that');
  const paper = page.locator('.ending-paper');
  const say = (key: StrKey): string => tIn('en', key, undefined, PLATE_BAGEL);
  for (const key of ['receipt.stamp', 'receipt.start', 'receipt.left'] as const) await expect(paper, key).toContainText(say(key));
  await expect(paper).toContainText(tIn('en', 'topping.sesame.name'));
  await expect(paper).toContainText(tIn('en', 'topping.salt.name'));
  await expect(paper).not.toContainText(tIn('en', 'topping.jimmies.name'));
  await expect(paper).toContainText(/Exactly as ordered\. Nothing on it\./);
  await expect(page.locator('.screen.ending')).toContainText(say('receipt.close'));
  await shot(page, 'receipt');

  // a Second Helping from the receipt: both are offered again, and with No Crew this time
  await page.click('.ending-seconds');
  await expect(dialog(page).locator('.dialog-btn')).toHaveText(['Donut', 'Everything bagel', 'Cancel']);
  await expect(order(page, 1)).toHaveText(/ · Bagel$/);
  await dialog(page).locator('[data-answer="bagel"]').click();
  await dialog(page).locator('[data-answer="noCrew"]').click();
  await playing(page);
  const s = await state(page);
  expect([await page.evaluate(() => window.__hts!.slot()), s.mode, s.removed]).toEqual([2, MODE_NO_CREW, 0]);
  await expect(legend(page)).toHaveText(say('map.legend.clean'));
});

test('the bagel ordered with the gamepad: the finished shift\'s card, the plate, the crew', async ({ page }) => {
  test.setTimeout(400_000);
  await page.addInitScript(plugInPad);
  await finished(page, PLATE_DONUT);
  await openTitle(page);
  await padWake(page);
  // down from Continue to the first card's buttons, and along them to its Second Helping
  const seconds = card(page, 1).locator('button[data-action="seconds"]');
  const there = (): Promise<boolean> => seconds.evaluate((e) => e === document.activeElement);
  for (let i = 0; i < 12 && !(await there()); i++) {
    const onCard = await page.evaluate(() => document.activeElement?.closest('.timecard') !== null);
    await padPress(page, onCard ? PAD.RIGHT : PAD.DOWN);
  }
  await expect(seconds).toBeFocused();
  await padPress(page, PAD.A);
  await expect(dialog(page).locator('[data-answer="donut"]')).toBeFocused();
  await padPress(page, PAD.RIGHT);
  await expect(dialog(page).locator('[data-answer="bagel"]')).toBeFocused();
  await padPress(page, PAD.A);
  await expect(dialog(page).locator('[data-answer="seconds"]')).toBeFocused();
  // B goes back without beginning anything
  await padPress(page, PAD.B);
  await expect(dialog(page)).toBeHidden();
  expect(await page.evaluate(() => window.__hts!.mode())).toBe('title');
  await expect(seconds).toBeFocused();
  await padPress(page, PAD.A);
  await expect(dialog(page).locator('[data-answer="donut"]')).toBeFocused();
  await padPress(page, PAD.RIGHT);
  await padPress(page, PAD.A);
  await expect(dialog(page).locator('[data-answer="seconds"]')).toBeFocused();
  await padPress(page, PAD.A);
  await playing(page);
  const s = await state(page);
  expect([await page.evaluate(() => window.__hts!.slot()), s.mode, s.removed]).toEqual([2, MODE_SECONDS, 0]);
  await expect(legend(page)).toHaveText(tIn('en', 'map.legend.clean', undefined, PLATE_BAGEL));
  expect(await page.evaluate(() => (window.__hts!.state() as unknown as { remaining: number }).remaining)).toBe(TOTAL_SPRINKLES);
});
