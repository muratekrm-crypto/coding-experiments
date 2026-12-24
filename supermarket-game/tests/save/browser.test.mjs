/** Saving in a real browser: its storages, its way of closing pages, and a host that puts a new build under the player. */
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { openGame } from '../../tools/lib/browser.mjs';

/** Milliseconds: the longest time for which one step may keep the page from drawing. */
const LONGEST_STEP = 4;

function hasBrowser() {
  try {
    return Boolean(createRequire(import.meta.url).resolve('playwright'));
  } catch {
    return false;
  }
}

describe.skipIf(!hasBrowser())('saved shops in a browser', () => {
  let game;
  let page;
  beforeAll(async () => {
    game = await openGame({ query: { test: 1, keep: 1, blind: 1 }, width: 640, height: 360 });
    page = game.page;
  }, 60_000);
  afterAll(async () => {
    await game?.close();
  });

  const open = async (query = 'test=1&keep=1&blind=1') => {
    await page.goto(`${game.url}?${query}`);
    await page.waitForFunction(() => window.__sc);
    await page.evaluate(() => __sc.ready);
  };
  const save = () => page.evaluate(async () => ({ isSafe: await __sc.saves.now(), ...__sc.saves.last.value }));
  const shops = () => page.evaluate(() => __sc.saves.shops.value.map(({ id, newest, copies }) => ({ id, name: newest.name, count: newest.count, copies: copies.length })));
  /** Short, so that a difference can be read. */
  const digest = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);
  const stateNow = async () => digest(await page.evaluate(() => __sc.save()));

  it('are there again after the page was loaded again', { timeout: 30_000 }, async () => {
    expect(await shops()).toMatchObject([{ count: 1 }]);
    await page.evaluate(async () => {
      __sc.do({ type: 'shop.open' });
      await __sc.advance(41, { fps: 0 });
    });
    expect(await save()).toMatchObject({ isSafe: true, state: 'done', place: 'indexed_db', lasts: true });
    const before = await stateNow();
    await open();
    expect(await stateNow()).toBe(before);
    expect(game.problems).toEqual([]);
  });

  it('lose nothing when the page is closed in the middle of the day', { timeout: 30_000 }, async () => {
    await open();
    await page.evaluate(() => __sc.advance(3.7, { fps: 0 }));
    const before = await stateNow();
    // Nobody asks for a save and waits for it: the next page comes at once.
    await page.goto('about:blank');
    await open();
    expect(await stateNow()).toBe(before);
    expect(game.problems).toEqual([]);
  });

  it('lose nothing either if only the IndexedDB is there', { timeout: 30_000 }, async () => {
    const other = await page.context().newPage();
    await other.addInitScript(() => Object.defineProperty(window, 'localStorage', { get: () => { throw new DOMException('Denied', 'SecurityError'); } }));
    const start = async () => {
      await other.goto(`${game.url}?test=1&keep=1&blind=1`);
      await other.waitForFunction(() => window.__sc);
      await other.evaluate(() => __sc.ready);
    };
    await start();
    const before = await other.evaluate(() => __sc.advance(2.1, { fps: 0 }).then(() => __sc.save()));
    await other.goto('about:blank');
    await start();
    expect(digest(await other.evaluate(() => __sc.save()))).toBe(digest(before));
    await other.close();
  });

  it('become two if one is open on two pages', { timeout: 30_000 }, async () => {
    await open();
    const [{ name }] = await shops();
    const other = await page.context().newPage();
    await other.goto(`${game.url}?test=1&keep=1&blind=1`);
    await other.waitForFunction(() => window.__sc);
    await other.evaluate(() => __sc.ready.then(() => __sc.advance(1, { fps: 0 })).then(() => __sc.saves.now()));
    const theirs = digest(await other.evaluate(() => __sc.save()));
    await other.close();
    await page.evaluate(() => __sc.advance(2, { fps: 0 }).then(() => __sc.saves.now()));
    const ours = await stateNow();
    await page.getByText(`Another page has saved this shop, too, so here it goes on as “${name} 2”.`).waitFor();
    await open();
    expect(await stateNow()).toBe(ours);
    expect((await shops()).map((shop) => shop.name)).toEqual([name, `${name} 2`]);
    const [first, second] = await shops();
    await page.evaluate((id) => __sc.saves.load(id), first.id);
    expect(await stateNow()).toBe(theirs);
    await page.evaluate((id) => __sc.saves.remove(id), second.id);
  });

  it('do not hold up the picture, not even the largest one', { timeout: 60_000 }, async () => {
    await open();
    const longest = await page.evaluate(async () => {
      __sc.newGame({ preset: 'full_shop' });
      await __sc.saves.begin({ name: 'Full' });
      const steps = [];
      for (let i = 0; i < 12; i++) {
        await __sc.advance(0.1, { fps: 0 });
        await __sc.saves.now();
        steps.push(__sc.saves.last.value.longest);
      }
      return steps.toSorted((a, b) => a - b);
    });
    // Half a millisecond each if one is alone. Others work on this machine, too, and may well spoil nine of twelve.
    expect(longest[2]).toBeLessThan(LONGEST_STEP);
  });

  it('follow the player into a new build', { timeout: 30_000 }, async () => {
    // What the host does: it asks the old page, loads the new one and hands over what it was given.
    await page.addInitScript(() => {
      let take = () => ({});
      window.claude = {
        hot: {
          snapshot: (given) => void (take = given),
          ready: (start) => setTimeout(() => start(JSON.parse(sessionStorage.getItem('left') ?? '{}'))),
        },
      };
      window.swap = () => sessionStorage.setItem('left', JSON.stringify(take()));
    });
    await open();
    const [first] = await shops();
    await page.evaluate((id) => __sc.saves.load(id), first.id);
    await page.evaluate(async () => {
      __sc.player.place(3, -4, 1);
      await __sc.advance(1, { fps: 0 });
      window.swap();
      // The worst case: the browser has kept nothing.
      localStorage.clear();
    });
    const before = await stateNow();
    await page.evaluate(() => new Promise((resolve) => {
      const request = indexedDB.deleteDatabase('small-change');
      request.addEventListener('success', () => resolve());
      request.addEventListener('blocked', () => resolve());
    }));
    await open();
    expect(await stateNow()).toBe(before);
    expect(await page.evaluate(() => __sc.saves.current.value)).toBe(first.id);
    expect(game.problems).toEqual([]);
  });

  it('go on without any storage, and the player knows', { timeout: 30_000 }, async () => {
    const closed = await page.context().newPage();
    await closed.addInitScript(() => {
      for (const name of ['localStorage', 'indexedDB']) Object.defineProperty(window, name, { get: () => { throw new DOMException('Denied', 'SecurityError'); } });
    });
    const complaints = [];
    closed.on('console', (message) => complaints.push(message.text()));
    // As a player opens it: in real time, without a script.
    await closed.goto(`${game.url}?blind=1`);
    await closed.getByRole('button', { name: 'New game' }).click();
    await closed.getByText('This browser keeps nothing: the shop is gone when you close the page.').waitFor();
    expect(complaints).toEqual([]);
    await closed.close();
  });

  it('are looked for before a new one is offered', { timeout: 30_000 }, async () => {
    const slow = await page.context().newPage();
    // An IndexedDB that never answers: after a few seconds it is given up.
    await slow.addInitScript(() => Object.defineProperty(window, 'indexedDB', { get: () => ({ open: () => new EventTarget(), databases: async () => [] }) }));
    await slow.goto(`${game.url}?blind=1`);
    await slow.getByText('One moment. I had the keys just now.').waitFor();
    expect(await slow.locator('.start button').count()).toBe(0);
    await slow.getByRole('button', { name: 'New game' }).waitFor();
    expect(await slow.getByText('One moment').count()).toBe(0);
    await slow.close();
  });

  it('are written without a script, too', { timeout: 30_000 }, async () => {
    const context = await page.context().browser().newContext({ viewport: { width: 640, height: 360 } });
    const player = await context.newPage();
    await player.goto(`${game.url}?blind=1`);
    await player.getByRole('button', { name: 'New game' }).click();
    const names = () =>
      player.evaluate(async () => {
        // Asking for it would make it, before the game does.
        if ((await indexedDB.databases()).length === 0) return [];
        const request = indexedDB.open('small-change');
        return new Promise((resolve) => {
          request.addEventListener('success', () => {
            const all = request.result.transaction('records').objectStore('records').getAllKeys();
            all.addEventListener('success', () => (request.result.close(), resolve(all.result)));
          });
        });
      });
    await expect.poll(names, { timeout: 20_000 }).toHaveLength(2);
    // The review pages leave no traces.
    const before = await names();
    await player.goto(`${game.url}?preset=slice&blind=1`);
    await player.locator('.ui-pages').waitFor({ state: 'attached' });
    const shopsIn = (list) => list.filter((name) => name.startsWith('shop/'));
    expect(shopsIn(await names())).toEqual(shopsIn(before));
    await context.close();
  });
});
