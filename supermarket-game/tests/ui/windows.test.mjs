/** Windows of every shape, in a real browser without a picture behind: what one reads is whole, and what one presses says so. */
import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { faultsOf, follows, isPostcard, pull, reset, SCENES, WINDOWS } from '../../tools/lib/windows.mjs';
import { sitDown } from '../game/driver.mjs';
import { describeOnce, SIM } from '../lib/once.mjs';

function hasBrowser() {
  try {
    return Boolean(createRequire(import.meta.url).resolve('playwright'));
  } catch {
    return false;
  }
}

const wanted = Object.keys(SCENES);

/** One page for all, so each of these begins where the one before has left it. */
describe.skipIf(!hasBrowser())('a window', () => {
  let hand;
  let page;
  beforeAll(async () => {
    hand = await sitDown({ title: true, click: false });
    ({ page } = hand);
  }, 60_000);
  afterAll(() => hand?.close());
  const pass = (seconds = 0.3) => page.evaluate((time) => __sc.advance(time, { fps: 10 }), seconds);
  /** The button that wears the badge, and the one that Enter would press. */
  const badge = () =>
    page.evaluate(() => {
      const names = [...document.querySelectorAll('.screen:not([data-leaving]) .button')].filter((button) => {
        const key = button.querySelector(".button-stub[data-code='Enter'] .key");
        return (key && key.checkVisibility({ visibilityProperty: true })) || getComputedStyle(button, '::after').content === '"Enter"';
      });
      return names.map((button) => button.querySelector('.button-face')?.childNodes[0]?.textContent ?? button.textContent);
    });

  it('as small as a postcard shows the whole title, and a click begins the game', async () => {
    await hand.resize(400, 225);
    await SCENES.title({ page });
    expect(await faultsOf(page)).toEqual([]);
    const { title, main } = await page.evaluate(() => {
      const box = (query) => document.querySelector(query).getBoundingClientRect().toJSON();
      return { title: box('.start-title'), main: box('.start .button-main') };
    });
    expect(title.top).toBeGreaterThan(225 * 0.3);
    expect(title.width).toBeGreaterThan(200);
    expect(main.bottom).toBeLessThan(225);
  });

  it('that is small offers the full screen next to the way into the game, and a large one at the end', async () => {
    // The page hears of its new size when the browser gets to it.
    const soon = () => expect.poll(buttons, { timeout: 5_000 });
    const buttons = () => page.locator('.start-row .button').allInnerTexts().then((all) => all.map((one) => one.split('\n')[0]));
    await soon().toEqual(['New game', 'Full screen', 'Settings']);
    await hand.resize(1280, 720);
    await pass();
    await soon().toEqual(['New game', 'Settings', 'Full screen']);
    await page.getByRole('button', { name: 'Full screen' }).click();
    await page.waitForFunction(() => document.fullscreenElement !== null);
    await pass();
    await soon().toEqual(['New game', 'Settings']);
    await page.evaluate(() => document.exitFullscreen());
    await page.waitForFunction(() => document.fullscreenElement === null);
    await pass();
    await soon().toHaveLength(3);
  });

  it('shows the badge of the Enter key on whatever that key would press', async () => {
    await page.evaluate(() => document.activeElement?.blur());
    expect(await badge()).toEqual(['New game']);
    await page.getByRole('button', { name: 'Settings' }).focus();
    expect(await badge()).toEqual(['Settings']);
    await page.keyboard.press('Enter');
    await pass(0.5);
    expect(await page.locator('.settings-sheet').isVisible()).toBe(true);
    await page.keyboard.press('Escape');
    await pass(0.5);
    const answer = page.evaluate(() => __sc.ui.ask({ title: 'Tear it up?', yes: 'Tear it up', no: 'Keep it' }));
    await pass();
    // The careful answer has the focus, though the other one is the main button.
    expect(await badge()).toEqual(['Keep it']);
    await page.keyboard.press('Tab');
    expect(await badge()).toEqual(['Tear it up']);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    expect(await answer).toBe(false);
    await pass(0.5);
  });

  it('hears a key as soon as the button for it is there, though nothing has been drawn yet', async () => {
    const answer = await page.evaluate(async () => {
      const asked = __sc.ui.ask({ title: 'Tear it up?', yes: 'Tear it up', no: 'Keep it' });
      const isThere = () => document.querySelector(".screen[aria-label='Tear it up?'] .button-stub[data-code='Enter']") !== null;
      // Neither a timer nor a picture comes between these.
      for (let i = 0; i < 200 && !isThere(); i++) await Promise.resolve();
      if (!isThere()) return 'no button';
      document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', bubbles: true, cancelable: true }));
      return Promise.race([asked, new Promise((done) => setTimeout(() => done('not heard'), 1_000))]);
    });
    expect(answer).toBe(true);
    await pass(0.5);
  });

  it('that is pulled leaves an open page open, and whoever walks walks on', async () => {
    await page.getByRole('button', { name: 'New game' }).click();
    await pass(2);
    await page.evaluate(() => __sc.newGame({ preset: 'slice' }));
    await pass(0.5);
    await page.mouse.click(640, 360);
    await hand.step(4);
    await page.evaluate(() => __sc.player.place(5, -2.5, Math.PI));
    await hand.down('KeyW');
    await hand.step(20);
    const places = [await hand.now()];
    for (const size of [[750, 800], [420, 720], [2560, 1080]]) {
      await hand.resize(...size);
      await hand.step(12);
      places.push(await hand.now());
    }
    await hand.up('KeyW');
    const ways = places.slice(1).map(({ x, z }, i) => Math.hypot(x - places[i].x, z - places[i].z));
    for (const way of ways) expect(way).toBeGreaterThan(0.1);
    await page.keyboard.press('Escape');
    await pass();
    const element = await page.locator('.menu').elementHandle();
    await hand.resize(750, 800);
    await pass();
    expect(await element.evaluate((menu) => menu.isConnected && menu.checkVisibility())).toBe(true);
    await page.keyboard.press('Escape');
    await pass(0.5);
  });

  it('says what the hands carry only while they are free to do something with it', async () => {
    const isSeen = async () => (await pass(0.5), page.evaluate(() => document.querySelector('.hud-carried')?.checkVisibility({ opacityProperty: true }) ?? null));
    await page.evaluate(() => (__sc.state().player.hands.left = { kind: 'cards', count: 1 }));
    expect(await isSeen()).toBe(true);
    // The day sheet does not cover it, nor does the menu.
    await page.keyboard.press('Escape');
    expect(await isSeen()).toBe(false);
    await page.keyboard.press('Escape');
    expect(await isSeen()).toBe(true);
    await page.evaluate(() => (__sc.state().player.hands.left = null));
  });

  it('breaks the small words of a prompt only between its parts, and no line begins or ends with a dot', async () => {
    const lines = new Set();
    for (const title of ['Tea', 'Chopped Tomatoes', 'Bramble End Raspberry Jam', 'Dunkerby Butter Biscuits, family tin']) {
      const parts = await page.evaluate(async (name) => {
        __sc.ui.prompt({ title: name, detail: '12 of 40 · room for 28 · ƒ0.75 · fair', offers: [{ key: 'KeyE', verb: 'Pour' }] });
        for (let i = 0; i < 2; i++) await new Promise((done) => requestAnimationFrame(done));
        const all = document.querySelector('.prompt-parts');
        const dot = Number.parseFloat(getComputedStyle(all.firstElementChild).paddingLeft);
        const edge = all.getBoundingClientRect().left + dot;
        return [...all.children].map((part) => {
          const { left, top, height } = part.getBoundingClientRect();
          return { text: part.textContent, top: Math.round(top), height, isFirst: Math.abs(left + dot - edge) < 1, isSeen: part.querySelector('.prompt-dot') !== null && left + dot / 2 > edge };
        });
      }, title);
      expect(parts.map(({ text }) => text).join('')).toBe(`${title} 12 of 40 · room for 28 · ƒ0.75 · fair`);
      const heights = parts.slice(1).map(({ height }) => height);
      expect(Math.max(...heights)).toBeLessThan(Math.min(...heights) * 1.5);
      for (const { isFirst, isSeen } of parts) expect(isSeen).toBe(!isFirst);
      lines.add(new Set(parts.map(({ top }) => top)).size);
    }
    expect(Math.max(...lines)).toBeGreaterThan(1);
  });

  it('shows every name on a prompt to its last letter, with small words behind it and without', async () => {
    const wrong = [];
    for (const [title, detail] of [['The shop is closed'], ['Dunkerby Butter Biscuits, family tin'], ['Tea'], ['Chopped Tomatoes', '12 of 40'], ['Bramble End Raspberry Jam', '12 of 40 · ƒ2.20 · fair']]) {
      await page.evaluate((words) => __sc.ui.prompt({ ...words, offers: [{ key: 'KeyE', verb: 'Open' }] }), { title, detail });
      wrong.push(...(await faultsOf(page)));
    }
    expect(wrong).toEqual([]);
  });
});

// The pages show what the bots of a whole week have left behind.
const NEEDS = [...SIM, 'src/ui', 'src/game', 'tools/bots', 'tools/lib/windows.mjs', 'tests/game/driver.mjs', 'tests/ui/windows.test.mjs'];

describeOnce('all there is to read, in every window', NEEDS, () => describe.skipIf(!hasBrowser()).each([1, 1.5])('with type of %s', (text) => {
  let hand;
  beforeAll(async () => {
    hand = await sitDown({ title: true, click: false });
    await hand.page.evaluate((size) => __sc.setting('textSize', size), text);
  }, 60_000);
  afterAll(() => hand?.close());

  it.each(wanted)('is whole, lies on nothing else and can be reached: %s', { timeout: 60_000 }, async (name) => {
    const { page } = hand;
    if (!follows(name)) await reset(hand);
    await SCENES[name]({ page, hand });
    const wrong = [];
    for (const size of WINDOWS.filter((one) => !isPostcard(one))) {
      await pull({ page, hand }, size);
      for (const fault of await faultsOf(page)) wrong.push(`${size.join('x')}: ${fault}`);
    }
    await hand.resize(1280, 720);
    expect(wrong).toEqual([]);
  });
}));
