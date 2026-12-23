/** What only a browser can tell: who has the mouse, what happens when it is taken away, and that keys are never left hanging. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sitDown } from './driver.mjs';

const until = (page, mode) => page.waitForFunction((wanted) => __sc.player.now().mode === wanted, mode);

describe('with the pointer lock of the browser itself', () => {
  let hand;
  beforeAll(async () => {
    hand = await sitDown({ lock: 'browser', click: false });
  });
  afterAll(async () => {
    expect(hand.problems).toEqual([]);
    expect(await hand.errors()).toEqual([]);
    await hand.close();
  });

  it('a click begins, and the first picture after a movement shows it', async () => {
    const { page } = hand;
    await hand.step();
    expect((await hand.now()).mode).toBe('waiting');
    expect(await page.locator('.prompt').textContent()).toContain('Look around');
    await page.mouse.click(640, 360);
    await until(page, 'locked');
    const before = await hand.now();
    await hand.face(before.heading - 0.3, 0.1);
    const now = await hand.now();
    expect(now.heading).toBeCloseTo(before.heading - 0.3, 1);
    expect(now.pitch).toBeCloseTo(0.1, 1);
  });

  it('a lost lock opens the menu once, and a click on its first line goes on', async () => {
    const { page } = hand;
    const menus = page.locator('.screen:not([data-leaving]) .menu');
    await page.evaluate(() => document.exitPointerLock());
    await until(page, 'waiting');
    await hand.step(2);
    expect(await menus.count()).toBe(1);
    await menus.getByRole('button').first().click();
    await hand.step(20);
    expect(await menus.count()).toBe(0);
    // One click is enough, though a browser may want a moment before it gives the mouse away again.
    await until(page, 'locked');
  });

  it('F changes to a free cursor and back, and the view stays where it is', async () => {
    const { page } = hand;
    await hand.moveTo(700, 300);
    await hand.step(2);
    const before = await hand.now();
    await hand.key('KeyF');
    await until(page, 'free');
    await hand.step(30);
    const free = await hand.now();
    expect(free.heading).toBeCloseTo(before.heading, 3);
    await hand.key('KeyF');
    await until(page, 'locked');
    await hand.step(10);
    expect((await hand.now()).heading).toBeCloseTo(before.heading, 3);
  });
});

describe('with the mouse in the game', () => {
  let hand;
  beforeAll(async () => {
    hand = await sitDown();
  });
  afterAll(async () => {
    expect(hand.problems).toEqual([]);
    expect(await hand.errors()).toEqual([]);
    await hand.close();
  });

  it('walks while a key is down, also after the page has lost the focus with it', async () => {
    const { page } = hand;
    await hand.face(Math.PI);
    await hand.down('KeyW');
    const path = await hand.record(0.3);
    expect(path.at(-1).speed).toBeGreaterThan(2);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    expect((await hand.record(0.4)).at(-1).speed).toBe(0);
    await hand.up('KeyW');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    expect((await hand.key('KeyS', 0.2)).at(-1).speed).toBeGreaterThan(1.5);
    await hand.record(0.4);
  });

  it('a button that is held stays down: a carton is poured out to the last tin', async () => {
    const { page } = hand;
    const left = () => page.evaluate(() => {
      const { shop, player } = __sc.state();
      return shop.cartons[player.hands.right?.carton]?.count;
    });
    await hand.walkTo(3.6, -1.7);
    await hand.pointAt(3.1, 0.15, -2.6);
    await hand.press('left');
    await hand.step(30);
    expect(await left()).toBe(7);
    await hand.walkTo(3.4, -4.2);
    await hand.pointAt(2.485, 1, -4.24);
    await page.mouse.down();
    for (let i = 0; i < 9; i++) await hand.step(5);
    await page.mouse.up();
    expect(await left()).toBe(0);
  });
});

describe('where the browser refuses it', () => {
  it('one click later one plays with the cursor: aims, turns by dragging and by the edge', async () => {
    const hand = await sitDown({ lock: 'refused' });
    try {
      expect((await hand.now()).mode).toBe('free');
      const { heading } = await hand.now();
      await hand.face(heading + 0.5);
      expect((await hand.now()).heading).toBeCloseTo(heading + 0.5, 1);
      await hand.walkTo(3.4, -1.9);
      await hand.pointAt(2.485, 0.65, -2.235);
      expect(await hand.aim()).toMatchObject({ target: { kind: 'slot', slot: '5:1:1' }, title: 'Chopped Tomatoes' });
      const before = await hand.now();
      await hand.moveTo(hand.width - 4, 360);
      const after = (await hand.record(0.5)).at(-1);
      expect(before.heading - after.heading).toBeGreaterThan(0.3);
      expect(hand.problems).toEqual([]);
      expect(await hand.errors()).toEqual([]);
    } finally {
      await hand.close();
    }
  });
});
