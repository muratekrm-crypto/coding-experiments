// No menu without a way back (docs/SPEC.md, "Known failures", "Input that breaks when pointer lock changes; a menu with
// no way back"; VER-060, job M7-13). Every screen, card and dialog, at each depth it can be opened at, is left by Escape,
// by the pad's B and by a click, and each leaves the player where they were: at work, on the break card or on the title,
// with the focus and the input context to go with it. The screens are opened through the hook (their own keys and buttons
// have their tests); the leaving is done with the key, the button and the mouse. What the browser's own pointer lock does
// on the way is locks.lock.spec.ts and pause.lock.spec.ts.

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';
import { AT_THE_PASS } from './layoutkit.ts';
import { PAD, padHold, padPress, padRelease, plugInPad } from './pad.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page and the state.
test.use({ paint: 'looked at' });

interface St {
  screen: string | null;
  overlay: string;
  context: string;
  onBreak: boolean;
  running: boolean;
}
const state = (page: Page): Promise<St> =>
  page.evaluate(() => {
    const { screen, overlay, context, onBreak, running } = window.__hts!.state() as unknown as St;
    return { screen, overlay, context, onBreak, running };
  });
const tick = (page: Page, secs = 0.1, fps = 20): Promise<void> => page.evaluate(([s, f]) => window.__hts!.advance(s, f, { drawEvery: 1e9 }), [secs, fps] as const);
type Name = Parameters<NonNullable<Window['__hts']>['screen']>[0];
const open = (page: Page, name: Name): Promise<void> =>
  page.evaluate((n) => {
    // the receipt for time away is only ever opened with an absence to tell of
    if (n === 'away') window.__hts!.command({ t: 'away', ticks: 20 * 3600 });
    else window.__hts!.screen(n);
    window.__hts!.advance(0.3, 10, { drawEvery: 1e9 });
  }, name);

const WAYS = ['Escape', 'B', 'click'] as const;
type Way = (typeof WAYS)[number];
/** Leave what is open by one of the three ways: `button` is what a click presses. */
async function leave(page: Page, way: Way, button: string): Promise<void> {
  if (way === 'Escape') await page.keyboard.press('Escape');
  else if (way === 'B') await padPress(page, PAD.B);
  else await page.click(button);
  await tick(page);
}

const AT_WORK: St = { screen: null, overlay: 'none', context: 'play', onBreak: false, running: true };
/** Escape over play leaves the line that asks for the click a browser wants before it gives the pointer: the world runs. */
const PROMPT: St = { screen: null, overlay: 'prompt', context: 'menu', onBreak: false, running: true };
const ON_BREAK: St = { screen: null, overlay: 'resume', context: 'menu', onBreak: true, running: false };

async function atThePass(page: Page): Promise<void> {
  await page.addInitScript(plugInPad);
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => {
    window.__hts!.freeze(true);
    // (only the interface is looked at: the world is drawn small)
    window.__hts!.settings({ renderScale: 25 });
  });
  await page.click('.overlay');
  await page.evaluate((code) => new Function('h', code)(window.__hts!), AT_THE_PASS);
  await tick(page);
  expect(await state(page)).toEqual(AT_WORK);
}

test('every screen opened at work is left by Escape, by B and by a click on its own button, back to work each time', async ({ page }) => {
  test.setTimeout(480_000);
  await atThePass(page);
  const over: Name[] = ['catalog', 'clock', 'map', 'tickets', 'perks', 'lostfound', 'plaques', 'handbook', 'away', 'ending'];
  for (const name of over) {
    for (const way of WAYS) {
      await open(page, name);
      expect(await state(page), `${name}, opened`).toMatchObject({ screen: name, context: 'menu', running: true });
      await leave(page, way, '.screen:not(.hidden) .menu-close:visible');
      const now = await state(page);
      if (way === 'Escape') {
        expect(now, `${name}, Escape`).toEqual(PROMPT);
        // a second Escape opens nothing; a click is back at work
        await page.keyboard.press('Escape');
        await tick(page);
        expect(await state(page), `${name}, Escape twice`).toEqual(PROMPT);
        await page.click('.overlay .btn');
        await tick(page);
      }
      expect(await state(page), `${name}, ${way}`).toEqual(AT_WORK);
    }
  }
});

test('the map with a thing taken up to move is left the same three ways, and the thing stays where it stood', async ({ page }) => {
  await atThePass(page);
  const inlets = (): Promise<unknown> => page.evaluate(() => window.__hts!.inletsAt());
  await page.evaluate(() => {
    const h = window.__hts!;
    const p = (h.state() as unknown as { player: { u: number; v: number } }).player;
    // an inlet out by the Pass, whatever the stage put down
    for (let d = 8; d < 40 && h.inletsAt().filter((i) => i[2] === 1).length === 0; d++) h.command({ t: 'place', kind: 'inlet', u: (p.u + d / 170 + 6.2831853) % 6.2831853, v: p.v });
  });
  const at = (await inlets()) as [number, number, number][];
  const k = at.findIndex((i) => i[2] === 1);
  expect(k).toBeGreaterThan(0);
  for (const way of WAYS) {
    await open(page, 'map');
    const [x, y] = await page.evaluate((i) => {
      const q = window.__hts!.mapFind('inlet', i)!;
      return window.__hts!.mapClient(q.x, q.y);
    }, k);
    await page.mouse.click(x, y, { button: 'right' });
    expect(await page.evaluate(() => window.__hts!.mapPeek().mode), way).toBe('move');
    // two presses at most: the thing put back, and out (B and Escape may do both at once)
    for (let i = 0; i < 2 && (await state(page)).screen !== null; i++) await leave(page, way, '.screen:not(.hidden) .menu-close:visible');
    expect((await state(page)).screen, way).toBeNull();
    if (way === 'Escape') {
      await page.click('.overlay .btn');
      await tick(page);
    }
    expect(await state(page), way).toEqual(AT_WORK);
    expect(await inlets(), way).toEqual(at);
  }
});

test('the break card and every screen over it: one level back each time, the world still until the card is left, and the card left the three ways', async ({ page }) => {
  test.setTimeout(360_000);
  await atThePass(page);
  const card = async (): Promise<void> => {
    await page.keyboard.press('Escape');
    await tick(page);
    expect(await state(page)).toEqual(ON_BREAK);
  };
  for (const name of ['settings', 'handbook'] as const) {
    for (const way of WAYS) {
      await card();
      await page.click(`.overlay-action[data-pause="${name}"]`);
      await tick(page);
      expect(await state(page), `${name}, opened`).toMatchObject({ screen: name, onBreak: true, running: false });
      await leave(page, way, '.screen:not(.hidden) .menu-close:visible');
      expect(await state(page), `${name}, ${way}: the card again`).toEqual(ON_BREAK);
      // and the card itself, the same way
      await leave(page, way, '.overlay .btn');
      if (way === 'Escape') {
        expect(await state(page)).toEqual(PROMPT);
        await page.click('.overlay .btn');
        await tick(page);
      }
      expect(await state(page), `the card, ${way}`).toEqual(AT_WORK);
    }
  }
  // a slot listening for a key on the settings' second page: a click on Cancel stops the listening and leaves the page
  // open; a held B and Escape, which no slot can take, stop it and are out to the card in one press. Nothing is bound
  const slot = (device: string) => page.locator(`.bind-row[data-action="interact"] .bind-slot[data-device="${device}"][data-slot="0"]`);
  const listening = async (device: string): Promise<void> => {
    await card();
    await page.click('.overlay-action[data-pause="settings"]');
    await page.click('.settings .menu-tab[data-tab="controls"]');
    await slot(device).click();
    await expect(slot(device)).toHaveClass(/listening/);
  };
  await listening('kbm');
  await page.click('.bind-notice-btns button:visible');
  await tick(page);
  await expect(slot('kbm')).not.toHaveClass(/listening/);
  expect((await state(page)).screen).toBe('settings');
  await leave(page, 'click', '.settings .menu-close');
  await leave(page, 'click', '.overlay .btn');
  expect(await state(page)).toEqual(AT_WORK);
  for (const way of ['B', 'Escape'] as const) {
    await listening(way === 'B' ? 'pad' : 'kbm');
    if (way === 'Escape') await leave(page, 'Escape', '');
    else {
      await padHold(page, PAD.B);
      // (how long it is held is told by the page's own clock)
      await expect
        .poll(async () => {
          await tick(page);
          return (await state(page)).screen;
        })
        .toBeNull();
      await padRelease(page, PAD.B);
      await tick(page);
    }
    expect(await state(page), way).toEqual(ON_BREAK);
    await leave(page, 'click', '.overlay .btn');
    expect(await state(page), way).toEqual(AT_WORK);
  }
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('hts.settings.v1') ?? '{}').bindings ?? {}), 'nothing was bound').toEqual({});
});

test('on the title: the settings, the credits and every kind of question, each left the three ways with nothing done', async ({ page }) => {
  test.setTimeout(480_000);
  await page.addInitScript(plugInPad);
  await page.goto('./?test=1&preset=test');
  const titled = (): Promise<unknown> => page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
  await titled();
  // a shift in slot 1, so that there is one to clear
  await page.click('.title-btn.new');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  await page.evaluate(() => window.__hts!.save());
  await page.goto('./?test=1&preset=test');
  await titled();
  await page.evaluate(() => {
    window.__hts!.freeze(true);
    window.__hts!.settings({ renderScale: 25 });
  });
  await tick(page, 0.3);
  const cards = (): Promise<unknown> => page.evaluate(() => JSON.stringify(window.__hts!.cards()));
  const before = await cards();
  for (const name of ['settings', 'credits'] as const) {
    for (const way of WAYS) {
      await page.click(`.title-btn.${name}`);
      await tick(page);
      expect((await state(page)).screen).toBe(name);
      await leave(page, way, '.screen:not(.hidden) .menu-close:visible');
      expect((await state(page)).screen, `${name}, ${way}`).toBeNull();
      expect(await page.evaluate(() => window.__hts!.mode())).toBe('title');
      // the focus is back on the button that opened it
      await expect(page.locator(`.title-btn.${name}`), `${name}, ${way}`).toBeFocused();
    }
  }
  const dialog = page.locator('.title-screen .dialog:not(.hidden)');
  for (const way of WAYS) {
    await page.click('[data-key="1:clear"]');
    await expect(dialog, way).toBeVisible();
    await leave(page, way, '.title-screen .dialog-btn[data-answer="cancel"]');
    await expect(dialog, way).toBeHidden();
    expect(await cards(), `cleared nothing, ${way}`).toBe(before);
  }
  // something told rather than asked: a file that is no save
  for (const way of WAYS) {
    const chooser = page.waitForEvent('filechooser');
    await page.click('[data-key="2:import"]');
    await (await chooser).setFiles({ name: 'not-a-save.txt', mimeType: 'text/plain', buffer: Buffer.from('sprinkles') });
    await expect(dialog, way).toBeVisible();
    await leave(page, way, '.title-screen .dialog-btn[data-answer="close"]');
    await expect(dialog, way).toBeHidden();
    expect(await cards(), way).toBe(before);
  }
  // Escape and B on the bare title do nothing: there is nothing under it
  await page.keyboard.press('Escape');
  await padPress(page, PAD.B);
  await tick(page);
  expect(await page.evaluate(() => window.__hts!.mode())).toBe('title');
  await expect(page.locator('.title-btn.new')).toBeVisible();
});
