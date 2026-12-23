/** The interface in a real browser: by keyboard only, without a jump when the typefaces arrive, and cheap while nothing happens. */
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

describe.skipIf(!hasBrowser())('the interface', () => {
  let game;
  let page;
  let client;
  beforeAll(async () => {
    game = await openGame({ query: { test: 1, stage: 'interface' }, width: 1280, height: 720 });
    page = game.page;
    client = await page.context().newCDPSession(page);
    await client.send('Performance.enable');
  }, 60_000);
  afterAll(async () => {
    await game?.close();
  });

  const turnTo = (name) => page.evaluate(async (to) => (__sc.page(to), await __sc.advance(0.4)), name);
  const pass = (seconds = 0.3) => page.evaluate((time) => __sc.advance(time), seconds);
  const press = async (...keys) => {
    for (const key of keys) await page.keyboard.press(key);
    await pass(0.1);
  };
  /** What has the focus, and whether one can see that. */
  const focus = () =>
    page.evaluate(() => {
      const element = document.activeElement;
      const box = element.getBoundingClientRect();
      const ringOf = (pseudo) => {
        const { outlineStyle, outlineWidth, content } = getComputedStyle(element, pseudo);
        return outlineStyle !== 'none' && Number.parseFloat(outlineWidth) >= 2 && (!pseudo || content !== 'none');
      };
      return {
        name: element.getAttribute('aria-label') ?? element.textContent.trim(),
        role: element.getAttribute('role') ?? element.localName,
        ring: element.matches(':focus-visible') && (ringOf(null) || ringOf('::before')),
        inside: box.width > 0 && box.top >= -1 && box.left >= -1 && box.bottom <= innerHeight + 1 && box.right <= innerWidth + 1,
        id: `${element.localName}.${element.className}.${Math.round(box.left)}.${element.getAttribute('aria-label') ?? element.textContent.slice(0, 20)}`,
      };
    });
  /** Milliseconds spent in scripts so far. */
  const scriptTime = async () => (await client.send('Performance.getMetrics')).metrics.find(({ name }) => name === 'ScriptDuration').value * 1000;
  const openPages = () => page.evaluate(() => document.querySelectorAll('.screen:not([data-leaving])').length);

  it('has the florin sign in every typeface', async () => {
    const missing = await page.evaluate(() => {
      const c = document.createElement('canvas').getContext('2d');
      const width = (font) => ((c.font = `100px ${font}`), c.measureText('ƒ').width);
      // Whatever stands behind it in the list must not matter, because the sign comes from the typeface itself.
      return ['Caprasimo', 'Schibsted Grotesk', 'Courier Prime', 'Covered By Your Grace'].filter((face) => width(`'${face}', monospace`) !== width(`'${face}', sans-serif`));
    });
    expect(missing).toEqual([]);
  });

  it.each(['order', 'settings', 'parts', 'signs', 'daysheet'])('lets the Tab key reach everything on "%s", and shows where it is', { timeout: 60_000 }, async (name) => {
    await turnTo(name);
    if (name === 'daysheet') await pass(3);
    const seen = new Map();
    let round = false;
    for (let i = 0; i < 90 && !round; i++) {
      const now = await focus();
      expect(now, `stop ${i} on ${name}`).toMatchObject({ ring: true, inside: true });
      round = seen.has(now.id);
      seen.set(now.id, now);
      await page.keyboard.press('Tab');
    }
    expect(round).toBe(true);
    // Whatever can be clicked is a stop, or belongs to a group that one walks with the arrows.
    const lost = await page.evaluate(() =>
      [...document.querySelectorAll('.screen button, .screen input, .screen [role=slider]')]
        .filter((element) => element.tabIndex < 0 && !element.closest('[role=tablist], [role=radiogroup], [role=listbox], [role=spinbutton], table, .search'))
        .map((element) => element.outerHTML.slice(0, 80)),
    );
    expect(lost).toEqual([]);
    await press('Escape');
    expect(await openPages()).toBe(0);
  });

  it('orders by keyboard alone', async () => {
    await turnTo('order');
    expect(await focus()).toMatchObject({ role: 'spinbutton' });
    const number = () => page.evaluate(() => Number(document.activeElement.getAttribute('aria-valuenow')));
    const before = await number();
    await press('ArrowRight', 'ArrowRight');
    expect(await number()).toBe(before + 2);
    const name = (await focus()).name;
    await press('ArrowDown');
    expect((await focus()).name).not.toBe(name);
    await press('Enter');
    expect(await openPages()).toBe(1);
  });

  it('turns the wheel over the whole end of a row, and scrolls elsewhere', async () => {
    await turnTo('order_long');
    const cell = await page.locator('.table-row td:last-child').nth(2).boundingBox();
    const value = () => page.locator('.table-row [role=spinbutton]').nth(2).getAttribute('aria-valuenow');
    const before = Number(await value());
    for (const [x, y] of [[2, 2], [cell.width - 2, cell.height - 2]]) {
      await page.mouse.move(cell.x + x, cell.y + y);
      await page.mouse.wheel(0, -100);
      await page.waitForTimeout(60);
      await pass(0.1);
    }
    expect(Number(await value())).toBe(before + 2);
    await page.mouse.move(cell.x - 200, cell.y);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(60);
    expect(await page.evaluate(() => document.querySelector('.table-area .scroll-area').scrollTop)).toBeGreaterThan(200);
  });

  it('asks on a slip, keeps the focus there and gives it back', async () => {
    await turnTo('parts');
    await page.evaluate(() => [...document.querySelectorAll('button')].find(({ textContent }) => textContent === 'Tear it up').focus());
    await press('Enter');
    await pass();
    expect(await openPages()).toBe(2);
    // The careful answer has the focus, and Tab stays on the slip.
    expect((await focus()).name).toContain('Keep it');
    await press('Tab');
    expect((await focus()).name).toContain('Tear it up');
    await press('Tab');
    expect((await focus()).name).toContain('Keep it');
    await press('Escape');
    expect([await openPages(), (await focus()).name]).toEqual([1, 'Tear it up']);
  });

  it('takes a new key, and leaves it with Escape without closing the page', async () => {
    await turnTo('parts');
    const field = page.locator('.key-field').first();
    await field.focus();
    await press('Enter');
    expect(await field.textContent()).toContain('Press a key');
    await press('Escape');
    expect([await openPages(), await field.textContent()]).toEqual([1, expect.stringContaining('C')]);
    await press('Enter');
    await press('KeyG');
    expect(await field.textContent()).toMatch(/G$/);
  });

  it('fits everything at one and a half times the text size', async () => {
    await page.evaluate(() => __sc.setting('textSize', 1.5));
    for (const name of ['order', 'settings', 'daysheet', 'parts', 'signs']) {
      await turnTo(name);
      const wide = await page.evaluate(() =>
        [...document.querySelectorAll('.screen:not([data-leaving]) button, .screen:not([data-leaving]) h1')]
          .filter((element) => element.getBoundingClientRect().right > innerWidth || element.getBoundingClientRect().left < 0)
          .map(({ textContent }) => textContent),
      );
      expect(wide, name).toEqual([]);
    }
    await page.evaluate(() => __sc.setting('textSize', 1));
  });

  it('draws 180 goods at once and changes one of them quickly', async () => {
    await turnTo('order_all');
    expect(await page.locator('.table-row').count()).toBe(180);
    // Only the row that changed and what adds up are drawn again; all rows would take 40 ms and more.
    // The best of a few rounds: on a crowded machine everything takes twice as long now and then.
    let time = Infinity;
    for (let round = 0; round < 6 && time >= 12; round++) {
      const before = await scriptTime();
      await page.evaluate(async () => {
        const stepper = document.querySelector('.table-row [role=spinbutton]');
        stepper.focus();
        for (let i = 0; i < 10; i++) {
          stepper.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight', bubbles: true, cancelable: true }));
          await new Promise((resolve) => setTimeout(resolve));
        }
      });
      time = Math.min(time, (await scriptTime() - before) / 10);
    }
    expect(time).toBeLessThan(12);
  });

  it('costs less than 0.2 ms of script per picture while nothing changes', { timeout: 30_000 }, async () => {
    await turnTo('hud');
    await pass(20);
    const pictures = 300;
    await page.evaluate(() => __sc.live(true));
    await page.waitForTimeout(300);
    const start = await scriptTime();
    // Counts pictures, and costs next to nothing itself.
    await page.evaluate((count) => new Promise((resolve) => {
      const next = () => (--count > 0 ? requestAnimationFrame(next) : resolve());
      next();
    }), pictures);
    const perPicture = ((await scriptTime()) - start) / pictures;
    await page.evaluate(() => __sc.live(false));
    expect(perPicture).toBeLessThan(0.2);
  });

  it('does not jump when the typefaces come late', { timeout: 30_000 }, async () => {
    await page.route('**/*.woff2', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 700));
      await route.continue();
    });
    await page.reload();
    await page.waitForFunction(() => window.__sc);
    const moved = await page.evaluate(async () => {
      let shift = 0;
      new PerformanceObserver((list) => list.getEntries().forEach(({ value }) => (shift += value))).observe({ type: 'layout-shift', buffered: true });
      await __sc.ready;
      await new Promise((resolve) => setTimeout(resolve, 500));
      return shift;
    });
    await page.unroute('**/*.woff2');
    // 0 as a rule. On a busy machine a word may once be a hair wider for a moment: 0.001 is three pixels of one line.
    expect(moved).toBeLessThan(0.003);
  });

  it('did all that without a word', () => {
    expect(game.problems).toEqual([]);
  });
});
