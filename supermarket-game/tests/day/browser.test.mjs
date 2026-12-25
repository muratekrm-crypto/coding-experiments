/** The first day of a player in a real browser: title, morning, evening, order, night. Without the shop itself, which takes a render slot. */
import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openGame } from '../../tools/lib/browser.mjs';

function hasBrowser() {
  try {
    return Boolean(createRequire(import.meta.url).resolve('playwright'));
  } catch {
    return false;
  }
}

/** What happens in real time takes long on a busy machine. */
const PATIENT = { timeout: 30_000, interval: 20 };

describe.skipIf(!hasBrowser())('the first day in a browser', () => {
  let game;
  let page;
  beforeAll(async () => {
    game = await openGame({ query: { test: 1, keep: 1, title: 1, blind: 1 }, width: 1280, height: 720 });
    page = game.page;
  }, 60_000);
  afterAll(async () => {
    await game?.close();
  });

  const pass = (seconds, fps = 10) => page.evaluate(([time, rate]) => __sc.advance(time, { fps: rate }), [seconds, fps]);
  const now = () =>
    page.evaluate(() => {
      const { clock, orders, money, player } = __sc.state();
      const shown = (selector) => document.querySelector(selector)?.textContent ?? null;
      return {
        day: clock.day, phase: clock.phase, sheet: __sc.day.sheet, underway: orders.underway.length, cash: money.cash, x: player.x, z: player.z,
        screens: [...document.querySelectorAll('.screen:not([data-leaving])')].map((screen) => screen.getAttribute('aria-label')),
        note: shown('.hud-note'), money: shown('.hud-money .t-price'),
      };
    });

  it('begins with the title and one press', { timeout: 30_000 }, async () => {
    expect(await now()).toMatchObject({ screens: ['Small Change'] });
    // It looks for shops that were kept before it offers a new one.
    await page.locator('.start button').first().waitFor();
    await page.keyboard.press('Enter');
    await pass(3);
    const first = await now();
    expect(first).toMatchObject({ day: 1, phase: 'morning', screens: [] });
    expect(first.note).toBeTruthy();
  });

  it('counts the takings into the tag in the corner while the till prints', { timeout: 60_000 }, async () => {
    await page.evaluate(() => {
      __sc.do({ type: 'shop.open' });
      __sc.do({ type: 'shop.close' });
      __sc.do({ type: 'player.pose', x: 6.35, z: -4.85, heading: 0, pitch: 0, crouched: false });
    });
    await pass(6);
    expect((await now()).screens).toEqual([]);
    await pass(2);
    expect(await now()).toMatchObject({ screens: ['Day sheet'], money: 'ƒ400.00' });
    // One press, and all of it is there; nothing has to be waited for.
    await page.keyboard.press('Space');
    await pass(1.5, 60);
    const { money, cash } = await now();
    expect(money).toBe(`ƒ${(cash / 100).toFixed(2)}`);
    await page.keyboard.press('Enter');
    await pass(0.6);
    expect(await now()).toMatchObject({ sheet: 'torn', screens: ['Day sheet'] });
  });

  it('takes on new goods from the clipboard, and has the first of them under the fingers', { timeout: 30_000 }, async () => {
    await page.keyboard.press('Enter');
    await pass(0.6);
    const before = await now();
    expect(before.screens).toEqual(['Order']);
    const offered = await page.evaluate(() => __sc.state().orders.offered[0]);
    // Its place stays empty, so the second half of a double click is for nobody.
    await page.locator('.coupon .button').first().dblclick();
    await pass(0.4);
    const { line, row, coupons } = await page.evaluate(() => ({
      line: __sc.state().orders.open.at(-1),
      row: document.activeElement?.closest('tr')?.querySelector('th')?.textContent,
      coupons: document.querySelectorAll('.coupon:not(.coupon-gone)').length,
    }));
    expect({ line, row }).toEqual({ line: offered, row: 'Plain Flour' });
    expect(coupons).toBe(1);
    expect((await now()).cash).toBe(before.cash - 1000);
  });

  it('orders with the keyboard alone, and tells the price', { timeout: 30_000 }, async () => {
    for (const key of ['ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowRight']) await page.keyboard.press(key);
    const before = await now();
    await page.keyboard.press('Enter');
    await pass(0.6);
    const after = await now();
    expect(after).toMatchObject({ underway: 1, screens: [] });
    expect(after.cash).toBeLessThan(before.cash);
  });

  it('goes to bed once, however often one presses, and wakes up with what was ordered', { timeout: 60_000 }, async () => {
    await page.evaluate(() => __sc.do({ type: 'player.pose', x: 1.2, z: -8, heading: -Math.PI / 2, pitch: -0.05, crouched: false }));
    await pass(0.3);
    for (let i = 0; i < 3; i++) {
      await page.keyboard.down('KeyE');
      await pass(0.1);
      await page.keyboard.up('KeyE');
      await pass(0.1);
    }
    expect((await now()).screens).toEqual(['Night']);
    // Escape is no way out of a dream.
    await page.keyboard.press('Escape');
    await pass(11);
    expect(await now()).toMatchObject({ day: 2, phase: 'morning', underway: 0, screens: [] });
    const saved = await page.evaluate(() => __sc.saves.shops.value.map(({ newest }) => newest.day));
    expect(saved).toEqual([2]);
  });

  it('leaves for the title and is back where it was, on the same page', { timeout: 60_000 }, async () => {
    const leave = async () => {
      await page.keyboard.press('Escape');
      await pass(0.4);
      await page.getByRole('button', { name: 'Save and leave' }).click();
      // The shop is written in real time, and the eyes open in that of the script.
      await pass(0.5);
      await expect.poll(async () => (await pass(0.1), (await now()).screens), PATIENT).not.toContain('Night');
    };
    await page.evaluate(() => {
      window.isTheSame = true;
      __sc.do({ type: 'player.pose', x: 6.5, z: -1.2, heading: 0.7, pitch: -0.2, crouched: false });
    });
    await pass(0.3);
    const before = await now();
    // A shop that cannot be kept is not left behind.
    await page.evaluate(() => {
      window.keeps = __sc.saves.now;
      __sc.saves.now = () => Promise.resolve(false);
    });
    await leave();
    expect(await now()).toEqual(before);
    // The slip waits until there is somebody to read it.
    await pass(0.3);
    expect(await page.locator('.layer-slips').innerText()).toContain('stays open');
    await page.evaluate(() => (__sc.saves.now = window.keeps));

    await leave();
    const outside = await page.evaluate(() => ({ shop: __sc.saves.current.value, shops: __sc.saves.shops.value.length, day: __sc.state().clock.day }));
    // The shop behind the title is nobody's, and is not kept.
    expect(outside).toEqual({ shop: null, shops: 1, day: 12 });
    expect((await now()).screens).toEqual(['Small Change']);
    expect(await page.evaluate(() => [document.querySelector('.layer-hud').hidden, document.pointerLockElement])).toEqual([true, null]);
    // The street goes on as long as anybody looks at it, and is still nobody's.
    await pass(30);
    expect(await page.evaluate(() => [__sc.saves.current.value, __sc.saves.shops.value.length])).toEqual([null, 1]);

    // The money of the shop behind the title is not that of the player: nothing was paid when the one takes the place of the other.
    await page.evaluate(() => {
      window.paid = [];
      const watch = new MutationObserver(() => window.paid.push(...[...document.querySelectorAll('.hud-change')].map(({ textContent }) => textContent)));
      watch.observe(document.querySelector('.layer-hud'), { childList: true, subtree: true, characterData: true });
    });
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await pass(0.1), await now()), PATIENT).toEqual(before);
    await pass(1, 30);
    expect(await page.evaluate(() => window.paid)).toEqual([]);
    expect(await page.evaluate(() => window.isTheSame)).toBe(true);
    expect(await page.evaluate(() => __sc.errors())).toEqual([]);
    expect(game.problems).toEqual([]);
  });

  it('finds the post on the fourth morning, and has it in front on the clipboard', { timeout: 60_000 }, async () => {
    for (let day = (await now()).day; day < 4; day++) {
      for (const type of ['shop.open', 'shop.close', 'day.end']) {
        await page.evaluate((next) => __sc.do({ type: next }), type);
        await pass(0.3);
      }
    }
    expect(await now()).toMatchObject({ day: 4, phase: 'morning' });
    await page.evaluate(() => __sc.do({ type: 'player.pose', x: 6.4, z: -1.3, heading: 0, pitch: -1.05, crouched: false }));
    await pass(2.5);
    await page.mouse.down();
    await pass(0.1);
    await page.mouse.up();
    await pass(1.2);
    expect((await now()).screens).toEqual(['Order']);
    expect(await page.locator('.coupon').first().getAttribute('class')).toContain('coupon-new');
    expect(await page.locator('.coupon').first().innerText()).toMatch(/From the sea/i);
    await page.keyboard.press('Escape');
    await pass(0.6);
    // Once is enough: it hangs with the others now.
    await page.keyboard.press('Tab');
    await pass(0.6);
    expect(await page.locator('.coupon-new').count()).toBe(0);
    expect(await page.evaluate(() => __sc.errors())).toEqual([]);
  });
});
