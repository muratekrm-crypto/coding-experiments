// The Supply Locker's lamp blinks until the locker has been opened once, slowly
// (well under three flashes a second); with reduced flashing it glows steadily
// instead; once the locker has been opened it is off, and stays off in the
// saved shift. The hooks stage display time and observe the lamp; the locker is
// opened with the real key, and the shift continued with a real click.
//
// Then the catalog's rules (docs/SPEC.md, "Rules for the catalog"; job M7-15): a row nearly affordable carries a mark
// of its own shape, pictured in English and Turkish (ECO-020); "Buying is one input. Holding the input buys
// repeatedly. The catalog remembers its page and scroll position." with a held mouse button, Enter and Space, the
// tabs clicked, the list scrolled with the wheel and the locker closed and opened with its key (ECO-021). The hooks
// stage the shift and the wages and advance the frozen clock; every press, click, turn of the wheel and key is real.
//
// HTS_LOCKER_SHOTS=<dir> also writes the pictures of docs/screenshots/m7/locker/ there.

import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { CATALOG, CATALOG_INDEX, priceMc } from '../../src/content/catalog.ts';
import { MARK_AFFORD, MARK_LOCK, MARK_MAX, MARK_NEAR, MARK_SHORT } from '../../src/ui/icons.ts';
import { expect, test, turnWheel } from './fixtures.ts';
import { staged } from './layoutkit.ts';
import { BUY } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page and the state.
test.use({ paint: 'looked at' });

async function openTitle(page: Page): Promise<void> {
  await page.goto('./?test=1&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
}

async function clockIn(page: Page, selector: string): Promise<void> {
  await page.click(selector);
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
}

/**
 * The lamp over 2.4 seconds of display time (two of its periods), one frame
 * every tenth of a second (1 lit, 0 dark). One frame per step, not six: with
 * software WebGL every frame drawn is real work for the GPU process, and a
 * backlog of hundreds keeps the page from answering for minutes.
 */
const sample = (page: Page): Promise<number[]> =>
  page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    const out: number[] = [];
    for (let i = 0; i < 24; i++) {
      h.advance(0.1, 10);
      out.push(h.render().lampLit);
    }
    return out;
  });

/** Press a key, then let one frame pass (the clock is frozen) and wait for the screen that should be open. */
async function pressFor(page: Page, key: string, screen: string | null): Promise<void> {
  await page.keyboard.press(key);
  await expect
    .poll(() =>
      page.evaluate(() => {
        window.__hts!.advance(0.1, 10);
        return window.__hts!.state().screen;
      }),
    )
    .toBe(screen);
}

/** Times the lamp comes on, per second of the sample. */
const flashesPerSecond = (lit: number[]): number => {
  let ons = 0;
  for (let i = 1; i < lit.length; i++) if (lit[i] === 1 && lit[i - 1] === 0) ons++;
  return ons / (lit.length * 0.1);
};

test('the Supply Locker blinks until it is opened once, glows steadily with reduced flashing, then stays off', async ({ page }) => {
  await openTitle(page);
  await clockIn(page, '.title-btn.new');

  const blinking = await sample(page);
  expect(blinking).toContain(1);
  expect(blinking).toContain(0);
  expect(flashesPerSecond(blinking)).toBeGreaterThan(0);
  expect(flashesPerSecond(blinking)).toBeLessThan(3);

  await page.evaluate(() => window.__hts!.settings({ reduceFlashing: true }));
  expect(new Set(await sample(page))).toEqual(new Set([1]));
  await page.evaluate(() => window.__hts!.settings({ reduceFlashing: false }));

  // Tab at the Pass opens the locker; Escape closes it again
  await pressFor(page, 'Tab', 'catalog');
  await pressFor(page, 'Escape', null);
  expect(new Set(await sample(page))).toEqual(new Set([0]));

  // the shift remembers: after a reload and Continue the lamp stays off
  await page.evaluate(async () => {
    if (!(await window.__hts!.save())) throw new Error('the save failed');
  });
  await page.reload();
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
  await clockIn(page, '.title-btn.continue');
  expect(new Set(await sample(page))).toEqual(new Set([0]));
});

// --- the rows' states and buying, through real input (job M7-15; ECO-020, ECO-021) -------------------------------

interface St {
  context: string;
  overlay: string;
  screen: string | null;
  money: number;
  tipsMc: number;
  levels: Record<string, number>;
  player: { u: number; v: number; dist: number };
}
const state = (page: Page): Promise<St> => page.evaluate(() => window.__hts!.state() as unknown as St);
/** Display frames with the clock frozen: `secs` of them at `fps`, the world not drawn. */
const tick = (page: Page, secs = 1 / 60, fps = 60): Promise<void> => page.evaluate(([s, f]) => window.__hts!.advance(s, f, { drawEvery: 1e9 }), [secs, fps] as const);
const price = (id: string, level: number): number => priceMc(CATALOG[CATALOG_INDEX.get(id)!], level);
const SHOTS = process.env.HTS_LOCKER_SHOTS ?? '';

/**
 * A fresh shift in `lang` (the clock frozen), `stage` run in the page, standing at the Pass by the Supply Locker; then
 * clocked in with a real click on the card, a moment of play, and the locker opened with its real key (Tab).
 */
async function atTheLocker(page: Page, stage: string, lang: 'en' | 'tr' = 'en'): Promise<void> {
  await staged(page, `${BUY}${stage}
    h.teleport(0, 0.6 / 57);
    h.look(0, -1.2);`, { lang });
  expect((await state(page)).overlay).toBe('start');
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  // a little play, until a plaque the stage's purchases earned has had its card and gone (it would show beside the locker)
  const gone = await page.evaluate(() => {
    for (let t = 0; t < 40; t += 0.5) {
      window.__hts!.advance(0.5, 4, { drawEvery: 1e9 });
      if (t >= 1.5 && !document.querySelector('.plaque-card.show')) return true;
    }
    return false;
  });
  expect(gone, 'the plaque card has gone').toBe(true);
  await pressFor(page, 'Tab', 'catalog');
  await tick(page, 0.2, 10);
}

/** The rows of the page shown: each one's item, its state (its class) and which of the five marks its tag carries. */
const rowsShown = (page: Page) =>
  page.evaluate((src) => {
    // each mark as the page writes it out once parsed
    const marks: Record<string, string> = {};
    for (const [k, html] of Object.entries(src)) {
      const d = document.createElement('div');
      d.innerHTML = html;
      marks[k] = d.innerHTML;
    }
    const out: { item: string; state: string; mark: string }[] = [];
    for (const r of document.querySelectorAll<HTMLElement>('.screen.catalog .menu-page:not(.hidden) .cat-row:not(.hidden)')) {
      const state = ['affordable', 'near', 'short', 'locked', 'maxed'].find((s) => r.classList.contains(s)) ?? '';
      const html = r.querySelector('.cat-mark')!.innerHTML;
      out.push({ item: r.dataset.item!, state, mark: Object.keys(marks).find((k) => marks[k] === html) ?? '?' });
    }
    return out;
  }, { affordable: MARK_AFFORD, near: MARK_NEAR, short: MARK_SHORT, locked: MARK_LOCK, maxed: MARK_MAX } as Record<string, string>);

for (const lang of ['en', 'tr'] as const) {
  test(`a row nearly affordable, on screen (${lang}): from 70% of its price its tag carries the half coin, apart in shape from affordable, saving up and locked`, async ({ page }) => {
    // the tweezers' speed and the apron's first levels owned; wages for the next speed level and 80% of Forgiving Tips
    const snap = price('tweezers.snap', 1);
    const wages = Math.round(0.8 * snap);
    expect(price('tweezers.speed', 2)).toBeLessThanOrEqual(wages);
    expect(wages).toBeGreaterThanOrEqual(0.7 * snap);
    expect(wages).toBeLessThan(0.7 * price('brush.unlock', 1));
    await atTheLocker(page, `
      h.grant(${price('tweezers.speed', 1) + price('carry.apron', 1)});
      buy('tweezers.speed'); buy('carry.apron');
      h.grant(${wages});`, lang);
    expect((await state(page)).money).toBe(wages);
    await expect(page.locator('.screen.catalog .menu-tab.current')).toHaveAttribute('data-branch', 'hands');
    const rows = await rowsShown(page);
    const of = (id: string) => rows.find((r) => r.item === id);
    // nearly affordable, and the rows around it in the other states, each with the mark of its own state
    expect(of('tweezers.speed')).toEqual({ item: 'tweezers.speed', state: 'affordable', mark: 'affordable' });
    expect(of('tweezers.snap')).toEqual({ item: 'tweezers.snap', state: 'near', mark: 'near' });
    expect(of('brush.unlock')).toEqual({ item: 'brush.unlock', state: 'short', mark: 'short' });
    expect(of('tweezers.multi')).toEqual({ item: 'tweezers.multi', state: 'locked', mark: 'locked' });
    for (const r of rows) expect(r.mark, r.item).toBe(r.state);
    // the shape: the half coin (a half disc drawn over the coin) is on the near row alone
    const half = '.cat-mark svg path[d^="M12 3.5 A8.5 8.5 0 0 1 12 20.5"]';
    await expect(page.locator(`.screen.catalog [data-item="tweezers.snap"] ${half}`)).toHaveCount(1);
    await expect(page.locator(`.screen.catalog .menu-page:not(.hidden) .cat-row:not(.hidden) ${half}`)).toHaveCount(1);
    // and in colour: its bar filled to the share of the price in hand, the button still offered
    const near = page.locator('.screen.catalog [data-item="tweezers.snap"]');
    await expect(near.locator('.cat-buy')).toBeEnabled();
    const fill = await near.locator('.cat-bar-fill').evaluate((e) => Number.parseFloat((e as HTMLElement).style.width));
    expect(fill).toBeCloseTo((100 * wages) / snap, 0);
    await expect(near.locator('.cat-mark')).toBeVisible();
    if (SHOTS) {
      mkdirSync(SHOTS, { recursive: true });
      await page.evaluate(() => {
        for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
        window.__hts!.draw();
      });
      await page.screenshot({ path: `${SHOTS}/catalog-near-1280x800-${lang}.png` });
    }
  });
}

/**
 * While the input is held: `secs` of display frames at 60 a second, one at a time, and the frames (counted from 1) at
 * which item `id` gained each level.
 */
const holdFrames = (page: Page, id: string, secs: number): Promise<number[]> =>
  page.evaluate(
    ([id, n]) => {
      const h = window.__hts!;
      const level = (): number => (h.state().levels as Record<string, number>)[id] ?? 0;
      const at: number[] = [];
      let was = level();
      for (let f = 1; f <= n; f++) {
        h.advance(1 / 60, 60, { drawEvery: 1e9 });
        const now = level();
        for (let l = was; l < now; l++) at.push(f);
        was = now;
      }
      return at;
    },
    [id, Math.round(secs * 60)] as const,
  );

/** The purchases of one hold, at frames `at`: the first at once, the next 0.35 s on, then one every 0.12 s (to a frame). */
function heldPace(at: readonly number[], n: number): void {
  expect(at).toHaveLength(n);
  expect(at[0]).toBeLessThanOrEqual(2);
  for (let k = 1; k < n; k++) {
    const due = (0.35 + (k - 1) * 0.12) * 60;
    // measured from the first purchase; a frame either way for where in its frame each one falls
    expect(Math.abs(at[k] - at[0] - due), `purchase ${k + 1} at frame ${at[k]} (the first at ${at[0]})`).toBeLessThanOrEqual(1.01);
  }
}

/**
 * A way from the first purchase of a shift to Instant Deposit and the Backpack Hopper, on which rows hang on one another in
 * every way there is: the levels one still needs of others, and the pouch that three items share.
 */
const BOUGHT = (
  'tweezers.speed carry.apron brush.unlock tweezers.speed tweezers.snap carry.apron carry.funnel carry.funnel carry.apron brush.radius ' +
  'brush.radius carry.apron legs.walk paper.raise carry.apron carry.tub paper.cert brush.radius brush.radius carry.tub ' +
  'carry.intake carry.intake carry.tub carry.intake carry.funnel carry.intake carry.funnel carry.tub scraper.unlock carry.funnel ' +
  'carry.instant carry.tub carry.hopper'
).split(' ');

test("a row says what is so after every purchase, its own or another item's: what it still needs, and what the pouch holds that three items share (D546)", async ({ page }) => {
  test.setTimeout(240_000);
  await atTheLocker(page, 'h.grant(1e12);');
  const catalog = page.locator('.screen.catalog');
  // the first thing a new player buys is the first thing that the brush, a row further down, needs
  const brush = catalog.locator('[data-item="brush.unlock"] .cat-needs-text');
  await expect(brush).toHaveText('Needs Quicker Fingers, level 1');
  await catalog.locator('[data-item="tweezers.speed"] .cat-buy').click();
  await page.evaluate(() => window.__hts!.advance(0.05, 60));
  await expect(brush).toHaveText('Needs Apron Pockets, level 1');
  // and what some wait for is a share of the donut: once it is reached, the row says what it needs besides (a page shows
  // two locked rows of a group at most, so the rows of pay that stand before the premium are opened first)
  await page.evaluate(() => {
    for (const item of ['carry.apron', 'brush.unlock', 'brush.radius', 'paper.cert', 'paper.cert', 'paper.cert'])
      if (!window.__hts!.command({ t: 'buy', item })) throw new Error(item + ' was not bought');
  });
  await catalog.locator('.menu-tab[data-branch="paperwork"]').click();
  const premium = catalog.locator('[data-item="paper.premium"] .cat-needs-text');
  await page.evaluate(() => window.__hts!.advance(0.05, 60));
  await expect(premium).toHaveText('Arrives when 0.2% of the donut is clear');
  await page.evaluate(() => {
    window.__hts!.crewRemove(70_000);
    window.__hts!.advance(0.05, 60);
  });
  await expect(premium).toHaveText('Needs Quicker Fingers, level 2');

  // and so on: after every purchase each row on every page as it stands, and as it reads once it is written anew (the language changed and back)
  const said = await page.evaluate((order) => {
    const h = window.__hts!;
    const root = document.querySelector('.screen.catalog')!;
    const words = (e: Element | null): string => (e ? [...e.childNodes].map((n) => n.textContent).join(' ').trim() : '');
    const rows = (): Record<string, string> => {
      const all: Record<string, string> = {};
      for (const tab of root.querySelectorAll<HTMLElement>('.menu-tab')) {
        if (!tab.checkVisibility()) continue;
        tab.click();
        h.advance(0.02, 60);
        for (const row of root.querySelectorAll<HTMLElement>('.cat-row')) {
          if (row.checkVisibility()) all[row.dataset.item!] = ['.cat-values', '.cat-needs-text', '.cat-price'].map((of) => words(row.querySelector(of))).join(' | ');
        }
      }
      return all;
    };
    const wrong: string[] = [];
    let read = 0;
    rows();
    for (const id of order) {
      if (!h.command({ t: 'buy', item: id })) wrong.push(`${id} was not bought`);
      const stands = rows();
      h.locale('tr');
      h.locale('en');
      for (const [item, is] of Object.entries(rows())) {
        read++;
        if (stands[item] !== is) wrong.push(`after ${id}, ${item} says "${stands[item]}", and it is "${is}"`);
      }
    }
    return { wrong, read, last: rows() };
  }, BOUGHT.slice(3));
  expect(said.wrong).toEqual([]);
  expect(said.read, 'rows read').toBeGreaterThan(400);
  expect(said.last['carry.apron'].split(' | ')[0], "the apron's row, bought out: the pouch with the tub and the hopper in it").toBe(
    said.last['carry.tub'].split(' | ')[0],
  );
});

test('held to buy again: a mouse button or Enter held buys again after 0.35 s, then every 0.12 s, and stops quietly when the wages run out; the page and its scroll are kept when the locker is closed and opened', async ({ page }) => {
  test.setTimeout(480_000);
  // wages for the apron's first four levels and the funnel's first three, and no more: neither's next level
  const apron = [1, 2, 3, 4].map((l) => price('carry.apron', l));
  const funnel = [1, 2, 3].map((l) => price('carry.funnel', l));
  const wages = 750_000;
  const sum = (a: number[]): number => a.reduce((x, y) => x + y, 0);
  expect(wages - sum(apron)).toBeLessThan(price('carry.apron', 5));
  expect(wages - sum(apron)).toBeGreaterThanOrEqual(sum(funnel));
  expect(wages - sum(apron) - sum(funnel)).toBeLessThan(price('carry.funnel', 4));
  await atTheLocker(page, `h.grant(${wages});`);
  const catalog = page.locator('.screen.catalog');
  const message = catalog.locator('.menu-message');
  const s0 = await state(page);
  expect(s0.money).toBe(wages);

  // the carry page, by a click on its tab
  await catalog.locator('.menu-tab[data-branch="carry"]').click();
  await expect(catalog.locator('.menu-tab.current')).toHaveAttribute('data-branch', 'carry');

  // the mouse: the left button held on the apron's price tag
  const tag = catalog.locator('[data-item="carry.apron"] .cat-buy');
  const box = (await tag.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  const byMouse = await holdFrames(page, 'carry.apron', 1.5);
  await page.mouse.up();
  console.log(`held mouse: levels at frames ${byMouse.join(', ')}`);
  heldPace(byMouse, 4);
  const s1 = await state(page);
  expect(s1.levels['carry.apron']).toBe(4);
  // exactly the four prices (and any order tip the shift paid meanwhile), and nothing said: the repeats stop quietly
  expect(s1.money).toBe(s0.money - sum(apron) + (s1.tipsMc - s0.tipsMc));
  await expect(message).toHaveText('');
  // let go, nothing more
  await tick(page, 0.6);
  expect((await state(page)).levels['carry.apron']).toBe(4);

  // the keyboard: down to the funnel's row (the arrow keys go down the rows), then Enter held
  for (let i = 0; i < 8; i++) {
    const at = await page.evaluate(() => (document.activeElement?.closest('.cat-row') as HTMLElement | null)?.dataset.item ?? '');
    if (at === 'carry.funnel') break;
    await page.keyboard.press('ArrowDown');
    await tick(page);
  }
  await expect(catalog.locator('.menu-page:not(.hidden) .cat-row.focus')).toHaveAttribute('data-item', 'carry.funnel');
  await page.keyboard.down('Enter');
  const byKey = await holdFrames(page, 'carry.funnel', 1.2);
  await page.keyboard.up('Enter');
  console.log(`held Enter: levels at frames ${byKey.join(', ')}`);
  heldPace(byKey, 3);
  const s2 = await state(page);
  expect(s2.levels['carry.funnel']).toBe(3);
  expect(s2.money).toBe(s1.money - sum(funnel) + (s2.tipsMc - s1.tipsMc));
  await expect(message).toHaveText('');
  await tick(page, 0.6);
  expect((await state(page)).levels['carry.funnel']).toBe(3);
  // Space held the same, on a row it cannot buy: the first press says why, and the hold buys nothing
  await page.keyboard.down('Space');
  await tick(page, 0.8);
  await page.keyboard.up('Space');
  expect((await state(page)).levels['carry.funnel']).toBe(3);
  await expect(message).toHaveText('Not enough wages yet.');

  // the page and each page's scroll: the carry page scrolled down with the wheel, then the hands page by its tab,
  // scrolled further
  const list = catalog.locator('.menu-list');
  const scrollOf = (): Promise<number> => list.evaluate((e) => Math.round(e.scrollTop));
  const wheel = async (dy: number): Promise<void> => {
    await turnWheel(page, list, dy);
    await tick(page, 0.1, 30);
  };
  await wheel(300);
  const carryAt = await scrollOf();
  expect(carryAt).toBeGreaterThan(100);
  await catalog.locator('.menu-tab[data-branch="hands"]').click();
  await tick(page, 0.1, 30);
  await wheel(900);
  const handsAt = await scrollOf();
  expect(handsAt).toBeGreaterThan(500);
  // closed with its key, a few seconds of play (a step out and back), and opened again with the key
  await pressFor(page, 'Tab', null);
  await page.keyboard.down('KeyW');
  await tick(page, 0.3, 30);
  await page.keyboard.up('KeyW');
  await page.keyboard.down('KeyS');
  await tick(page, 0.3, 30);
  await page.keyboard.up('KeyS');
  await tick(page, 2, 10);
  await pressFor(page, 'Tab', 'catalog');
  await tick(page, 0.2, 30);
  // the same page at the same scroll
  await expect(catalog.locator('.menu-tab.current')).toHaveAttribute('data-branch', 'hands');
  expect(await scrollOf()).toBe(handsAt);
  // the focus (its ring) on a row in view, where the keys take it from, not on the row it was on, scrolled out of view
  // (a locked row's button is disabled and takes no focus in the page; the locker keeps its focus itself)
  const focusSeen = (): Promise<boolean> =>
    page.evaluate(() => {
      const list = document.querySelector('.screen.catalog .menu-list')!.getBoundingClientRect();
      const row = document.querySelector('.screen.catalog .menu-page:not(.hidden) .cat-row.focus');
      const b = row?.getBoundingClientRect();
      return !!b && b.top >= list.top - 1 && b.bottom <= list.bottom + 1;
    });
  expect(await focusSeen()).toBe(true);
  // and the other page where it was left, and back
  await catalog.locator('.menu-tab[data-branch="carry"]').click();
  await tick(page, 0.1, 30);
  expect(await scrollOf()).toBe(carryAt);
  expect(await focusSeen()).toBe(true);
  await catalog.locator('.menu-tab[data-branch="hands"]').click();
  await tick(page, 0.1, 30);
  expect(await scrollOf()).toBe(handsAt);
});
