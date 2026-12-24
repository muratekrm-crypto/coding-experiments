/** The page with the settings in a real browser: from wherever one is and back again, with one hand only, and after a reload. */
import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openGame } from '../../tools/lib/browser.mjs';
import { sitDown } from '../game/driver.mjs';

function hasBrowser() {
  try {
    return Boolean(createRequire(import.meta.url).resolve('playwright'));
  } catch {
    return false;
  }
}

const screens = (page) => page.evaluate(() => [...document.querySelectorAll('.screen:not([data-leaving])')].map((screen) => screen.getAttribute('aria-label')));

describe.skipIf(!hasBrowser())('settings, wherever one is', () => {
  let hand;
  let page;
  beforeAll(async () => {
    hand = await sitDown({ preset: 'slice' });
    ({ page } = hand);
  }, 90_000);
  afterAll(async () => {
    expect([...hand.problems, ...(await hand.errors())]).toEqual([]);
    await hand.close();
  });

  const pass = (seconds = 0.4) => page.evaluate((time) => __sc.advance(time, { fps: 10 }), seconds);
  const setting = (role, name) => page.locator('.settings-sheet').getByRole(role, { name, exact: true });
  const button = (name) => page.getByRole('button', { name });
  /** With the keyboard: Tab until it has the focus. */
  const tabTo = async (locator) => {
    for (let i = 0; i < 60; i++) {
      if (await locator.evaluate((element) => element === document.activeElement)) return;
      await page.keyboard.press('Tab');
    }
    throw new Error(`Tab never comes to ${locator}`);
  };
  const HANDS = {
    keyboard: async (locator) => {
      await tabTo(locator);
      await page.keyboard.press('Enter');
    },
    // Only the menu itself needs a key: the mouse belongs to the view until then.
    mouse: (locator) => locator.click(),
  };

  const PLACES = {
    'in the shop, with a carton': async () => {
      await page.evaluate(() => {
        const { id, at } = Object.values(__sc.state().shop.cartons)[0];
        __sc.player.place(at.x ?? 5, (at.z ?? -3) + 0.6, Math.PI, -0.6);
        __sc.do({ type: 'carton.take', carton: id });
      });
    },
    'behind the counter, with somebody waiting': async () => {
      await page.evaluate(() => {
        const till = Object.values(__sc.state().tills)[0];
        const { x, z } = __sc.state().shop.furniture[till.id];
        __sc.player.place(x, z - 1.1, 0, -0.5);
        __sc.do({ type: 'till.enter', till: till.id });
        const basket = { kind: 'basket', goods: [{ product: 'vob_garden_peas', best: null, sticker: null, slot: null }] };
        const { id } = __sc.do({ type: 'body.place', body: { look: 'halloran', x: x - 0.12, z: z + 0.78, heading: Math.PI, hands: { left: basket, right: null } } });
        __sc.do({ type: 'till.join', till: till.id, by: id, payer: { patience: 90, generous: 0, honest: true, way: 'round' } });
      });
      await pass(3);
    },
    'in the evening': async () => {
      await page.evaluate(() => {
        __sc.newGame({ preset: 'slice' });
        __sc.do({ type: 'shop.open' });
        __sc.do({ type: 'shop.close' });
      });
      // The till hands out its sheet by itself, and one puts it away.
      await pass(15);
      await page.keyboard.press('Escape');
      await pass(1);
    },
  };

  it.each(Object.keys(PLACES).flatMap((place) => Object.keys(HANDS).map((by) => [place, by])))('%s, by %s only', { timeout: 120_000 }, async (place, by) => {
    const use = HANDS[by];
    await page.evaluate(() => __sc.newGame({ preset: 'slice' }));
    await PLACES[place]();
    await pass();
    const now = async () => ({ world: await page.evaluate(() => __sc.save()), ...(await hand.now()), screens: await screens(page) });
    const before = await now();

    await page.keyboard.press('Escape');
    await pass();
    await use(button('Settings'));
    // The page is there in the very next picture.
    await hand.step(1);
    expect(await screens(page)).toContain('Settings');
    await pass();
    if (by === 'mouse') await page.getByRole('tab', { name: 'Mouse' }).click();
    else {
      await tabTo(page.getByRole('tab', { name: 'Picture' }));
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight');
    }
    await pass(0.2);
    await use(setting('switch', 'Invert mouse'));
    await pass(0.2);
    expect(await setting('switch', 'Invert mouse').getAttribute('aria-checked')).toBe('true');
    await use(button('Back to how it was'));
    await pass(0.2);
    expect(await setting('switch', 'Invert mouse').getAttribute('aria-checked')).toBe('false');
    if (by === 'mouse') await page.locator('.settings-sheet').getByRole('button', { name: 'Back', exact: false }).first().click();
    else await page.keyboard.press('Escape');
    await pass();
    await use(button('Back to the shop'));
    await hand.arrive();
    await hand.step(1);
    const after = await now();
    expect(after.screens).toEqual(before.screens);
    // The world has stood still. The few pictures after the page let it go on for a moment.
    const { clock, player, money, tills } = JSON.parse(after.world);
    const was = JSON.parse(before.world);
    expect({ player, money, day: clock.day, phase: clock.phase, stages: Object.values(tills).map(({ visits }) => visits.map(({ stage }) => stage)) })
      .toEqual({ player: was.player, money: was.money, day: was.clock.day, phase: was.clock.phase, stages: Object.values(was.tills).map(({ visits }) => visits.map(({ stage }) => stage)) });
    expect(JSON.parse(after.world).tick - was.tick).toBeLessThan(8);
    expect([after.x, after.z, after.heading, after.pitch]).toEqual([before.x, before.z, before.heading, before.pitch]);
  });

  it('swaps two keys, or leaves both', { timeout: 60_000 }, async () => {
    await page.keyboard.press('Escape');
    await pass();
    await button('All keys').click();
    await pass();
    const field = (name) => page.locator('.keys-line', { has: page.getByText(name, { exact: true }) }).locator('.key-field').first();
    const change = async (name, key) => {
      await field(name).focus();
      await page.keyboard.press('Enter');
      await pass(0.1);
      await page.keyboard.press(key);
      await pass(0.1);
    };
    const both = async () => [await field('Crouch').innerText(), await field('Opera glasses').innerText()].map((text) => text.trim().split('\n').at(-1));
    await change('Crouch', 'KeyV');
    expect(await page.locator('.keys-swap').innerText()).toContain('V is already: Opera glasses');
    // Escape leaves the question, not the page.
    await page.keyboard.press('Escape');
    await pass(0.2);
    expect(await page.locator('.keys-swap').count()).toBe(0);
    expect(await both()).toEqual(['C', 'V']);
    await change('Crouch', 'KeyV');
    await page.keyboard.press('Enter');
    await pass(0.2);
    expect(await both()).toEqual(['V', 'C']);
    // What is printed on the menu goes with it.
    await page.keyboard.press('Escape');
    await pass();
    expect(await button('Try them now').innerText()).toMatch(/C\s*$/);
    await page.evaluate(() => __sc.setting('keys', {}));
    await page.keyboard.press('Escape');
    await pass();
  });
});

describe.skipIf(!hasBrowser())('settings, after a reload', () => {
  it.each(['with', 'without'])('are there again %s localStorage, and the title does not jump', { timeout: 120_000 }, async (how) => {
    const game = await openGame({ query: { test: 1, keep: 1, title: 1, blind: 1 }, width: 1280, height: 720 });
    try {
      const { page } = game;
      const open = async () => {
        await page.reload();
        await page.waitForFunction(() => window.__sc);
      };
      if (how === 'without') {
        await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('no', 'SecurityError'); } }));
        await open();
      }
      const pass = (seconds) => page.evaluate((time) => __sc.advance(time, { fps: 20 }), seconds);
      await page.evaluate(() => __sc.ready);
      await page.locator('.start button').first().waitFor();
      await pass(1);
      await page.getByRole('button', { name: 'Settings' }).click();
      await page.waitForSelector('.settings-sheet');
      await pass(0.5);
      await page.getByRole('tab', { name: 'Comfort' }).click();
      await page.getByRole('slider', { name: 'Text size' }).press('End');
      await page.getByRole('switch', { name: 'Less motion' }).click();
      await pass(1);
      await page.addInitScript(() => {
        // Every size the title ever has.
        window.sizes = new Set();
        const look = () => {
          const title = document.querySelector('.start');
          if (title) window.sizes.add(document.documentElement.style.getPropertyValue('--text-size'));
          requestAnimationFrame(look);
        };
        look();
      });
      // Back to the title, a new shop, and out by "Save and leave" in the same moment in which something is changed: then the page may go.
      await page.keyboard.press('Escape');
      await pass(0.5);
      await page.getByRole('button', { name: 'New game' }).click();
      await pass(4);
      await page.keyboard.press('Escape');
      await pass(0.5);
      await page.evaluate(() => {
        for (let volume = 0; volume < 10; volume++) __sc.setting('volume', volume / 20);
        [...document.querySelectorAll('.menu button')].find(({ textContent }) => textContent === 'Save and leave').click();
      });
      // The shop is written in real time, and the eyes open in that of the script.
      for (let i = 0; i < 100 && !(await page.locator('.start').getByText('Continue').isVisible()); i++) await pass(0.1);
      await page.reload();
      await page.waitForFunction(() => window.__sc);
      await page.evaluate(() => __sc.ready);
      await page.locator('.start button').first().waitFor();
      await pass(1);
      await page.getByRole('button', { name: 'Settings' }).click();
      await page.waitForSelector('.settings-sheet');
      await pass(0.5);
      await page.getByRole('tab', { name: 'Sound' }).click();
      expect(await page.getByRole('slider', { name: 'Everything' }).getAttribute('aria-valuetext')).toBe('45 %');
      expect(await page.evaluate(() => [...window.sizes])).toEqual(['1.5']);
      expect(await page.evaluate(() => document.documentElement.dataset.motion)).toBe('less');
      expect(await page.evaluate(() => { try { return Boolean(window.localStorage); } catch { return false; } })).toBe(how === 'with');
      expect(game.problems).toEqual([]);
    } finally {
      await game.close();
    }
  });
});
