// The trial shift (docs/SPEC.md, stretch goals: "a demo build flag that ends after zone 3 (about an hour) with a
// "shift's over" card and carries its save into the full game"; job S-1; src/app/trial.ts). The test build has it on a
// page opened with `&trial=1`. The certificate for zone 4 is bought at the Supply Locker with real input; the card comes
// when its ceremony is over, the world stands still, and no key, click or button of the pad brings play back; the file
// it exports goes on in a page without the flag, from the same state, with zone 4 open to work. Then the ways round it:
// Continue, a shift from the full game already past zone 3, a disk with no room, time away that ends the shift, a
// short scene under way, and the pad.

import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { CEREMONY, TRIAL_ZONES } from '../../src/app/trial.ts';
import { CATALOG, CATALOG_INDEX, priceMc } from '../../src/content/catalog.ts';
import { passProp } from '../../src/content/pass.ts';
import { ZONES } from '../../src/content/zones.ts';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';
import { R_MAJOR, R_TUBE, TOTAL_SPRINKLES } from '../../src/sim/geom.ts';
import { expect, fullDisk, layoutProblems, test } from './fixtures.ts';
import { focusInView, reach } from './layoutkit.ts';
import { PAD, padPress, padWake, plugInPad } from './pad.ts';
import { BUY } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page and the state.
test.use({ paint: 'looked at' });

const CERT_4 = priceMc(CATALOG[CATALOG_INDEX.get('paper.cert')!], TRIAL_ZONES);
const CHUTE = passProp('chute');
const CARD = '.screen.trial:not(.hidden)';

interface St {
  tick: number;
  removed: number;
  remaining: number;
  money: number;
  debt: number;
  screen: string | null;
  overlay: string;
  context: string;
  levels: Record<string, number>;
}
const state = (page: Page): Promise<St> => page.evaluate(() => window.__hts!.state() as unknown as St);
const hashOf = (page: Page): Promise<string> => page.evaluate(() => window.__hts!.hash());
const stored = (page: Page): Promise<number> => page.evaluate(() => window.__hts!.cards()[0].tick ?? -1);
/** Frames of the game's own loop with the clock frozen, none of them drawn. */
const frames = (page: Page, secs: number, fps = 20): Promise<void> => page.evaluate(([s, f]) => window.__hts!.advance(s, f, { noDraw: true }), [secs, fps] as const);

/** The title, with the trial shift or (`trial` false) as the full game. */
async function openTitle(page: Page, trial = true): Promise<void> {
  await page.goto(`./?test=1&preset=test${trial ? '&trial=1' : ''}`);
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
}

/** A click on `selector` opens a shift. */
async function clockIn(page: Page, selector: string): Promise<void> {
  await page.click(selector);
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
}

/**
 * A new shift from the title brought half an hour on (the reference player's), its clock frozen: zones 1 to 3 certified and
 * the wages for zone 4's certificate in hand, by the Supply Locker, looking along the glaze.
 */
async function threeZones(page: Page, trial = true): Promise<void> {
  await openTitle(page, trial);
  await clockIn(page, '.title-btn.new');
  await page.evaluate(
    ([buy, mc]) => {
      const h = window.__hts!;
      h.freeze(true);
      new Function('h', 'mc', `${buy}
        h.fixture('30min');
        h.overlay('none');
        h.teleport(0, 0.6 / 57);
        h.grant(1e9);
        while ((h.state().levels['paper.cert'] ?? 0) < 2) buy('paper.cert');
        h.grant(Math.max(0, mc - h.state().money));
        h.look(0, -1.2);
        h.advance(12, 4, { noDraw: true });`)(h, mc);
    },
    [BUY, CERT_4] as const,
  );
  expect((await state(page)).levels['paper.cert']).toBe(2);
}

/** The certificate for zone 4 as a script buys it, at the Pass. */
const certify = (page: Page): Promise<void> =>
  page.evaluate(() => {
    if (!window.__hts!.command({ t: 'buy', item: 'paper.cert' })) throw new Error('the certificate was refused');
  });

/** The shift is over: the display has stepped aside (the card comes once the shift is saved). */
const over = (page: Page): Promise<boolean> => page.evaluate(() => document.querySelector('.hud')!.classList.contains('title-open'));

/** Frames until the card is up; the seconds it took. */
async function untilCard(page: Page, most = 20): Promise<number> {
  for (let t = 0.25; t <= most; t += 0.25) {
    await frames(page, 0.25);
    // (over, it saves first, in the browser's own time)
    if (await over(page)) {
      await expect(page.locator(CARD)).toBeVisible();
      return t;
    }
  }
  throw new Error(`no card in ${most} seconds`);
}

const say = (key: keyof typeof EN, p: Record<string, string | number> = {}, dict: Record<string, string> = EN): string => dict[key].replace(/\{(\w+)\}/g, (_, k: string) => String(p[k]));

/** Nothing of play is on screen: no display, no card over play, no prompt. */
async function atRest(page: Page): Promise<void> {
  expect(await page.locator('.hud').evaluate((e) => [...e.children].filter((c) => (c as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true })).map((c) => c.className))).toEqual([]);
  expect((await state(page)).overlay).toBe('none');
}

test('the certificate for zone 4 bought at the locker ends the trial shift: its ceremony plays, then the card, and nothing brings play back; its file goes on in the full game, and Continue shows the card again', async ({ page }, testInfo) => {
  test.setTimeout(420_000);
  await threeZones(page);
  // bought with the real key and a real click
  await page.keyboard.press('Tab');
  await frames(page, 0.2);
  expect((await state(page)).screen).toBe('catalog');
  await page.click('.screen.catalog .menu-tab[data-branch="paperwork"]');
  await page.click('.screen.catalog [data-item="paper.cert"] .cat-buy');
  await frames(page, 0.2);
  expect((await state(page)).levels['paper.cert']).toBe(3);
  // with the locker still open the ceremony waits, and so does the card
  await frames(page, 12);
  expect((await state(page)).screen).toBe('catalog');
  await page.keyboard.press('Escape');
  await frames(page, 0.1);
  // (closed, it asks for the pointer back; the headless shell refuses it, and the prompt goes up: clicked away)
  await expect.poll(async () => (await state(page)).overlay).toBe('prompt');
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  const bought = (await state(page)).tick;
  expect(await untilCard(page)).toBeGreaterThanOrEqual(CEREMONY.bought - 0.3);
  const end = await state(page);
  expect(end.tick, 'the ceremony was play').toBeGreaterThan(bought + 180);
  expect(end.screen).toBe('trial');
  await atRest(page);

  // what it says is so
  const card = page.locator(CARD);
  await expect(card.locator('.trial-title')).toHaveText(say('trial.over'));
  const s = Math.floor(end.tick / 60);
  const lines = await card.locator('.trial-row').evaluateAll((rows) => rows.map((r) => [r.querySelector('dt')!.textContent, r.querySelector('dd')!.textContent]));
  expect(lines).toEqual([
    [say('card.shiftTime'), say('fmt.ms', { m: Math.floor(s / 60), s: s % 60 })],
    [say('receipt.removed'), end.removed.toLocaleString('en-US')],
    [say('receipt.left'), end.remaining.toLocaleString('en-US')],
  ]);
  expect(end.removed + end.remaining).toBe(TOTAL_SPRINKLES);
  await expect(card.locator('.trial-kept')).toHaveText(say('trial.kept'));
  await expect(card.locator('.trial-on')).toHaveText(say('trial.goOn'));
  // no price, no link, nothing to buy
  expect(await card.innerText()).not.toMatch(/\$|https?:|www|\bbuy\b|store|unlock/i);
  await expect(card.locator('a')).toHaveCount(0);
  await expect(card.locator('button')).toHaveCount(2);
  await expect(card.locator('.trial-export')).toBeFocused();

  // the clock runs on: nothing ticks, and no key, click or turn of the wheel brings play back
  const hash = await hashOf(page);
  await page.evaluate(() => window.__hts!.freeze(false));
  for (const key of ['Escape', 'KeyW', 'KeyP', 'Digit2', 'KeyM', 'KeyJ', 'Escape']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(60);
  }
  await page.mouse.click(20, 400);
  await page.mouse.click(640, 780);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__hts!.freeze(true));
  await frames(page, 1);
  expect(await state(page)).toMatchObject({ tick: end.tick, screen: 'trial', overlay: 'none', context: 'menu' });
  expect(await hashOf(page)).toBe(hash);
  // photo mode either (its key is P, and the card has no button for it)
  expect(await page.evaluate(() => window.__hts!.photo())).toBeNull();
  await expect(card).toBeVisible();
  await atRest(page);

  // a click beside the card took the focus off it: a movement key brings it back to Export; Tab walks the two
  await expect(card.locator('button:focus')).toHaveCount(0);
  await page.keyboard.press('KeyS');
  await frames(page, 0.1);
  await expect(card.locator('.trial-export')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(card.locator('.trial-back')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(card.locator('.trial-export')).toBeFocused();

  // exported with Enter: a file, and the card says which
  const [download] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  const file = testInfo.outputPath('trial.json');
  await download.saveAs(file);
  await expect(card.locator('.trial-said')).toHaveText(say('dlg.exportedAs', { file: download.suggestedFilename() }));
  // nothing in it says it came from a trial
  const text = readFileSync(file, 'utf8');
  expect(JSON.parse(text)).toMatchObject({ game: 'hold-the-sprinkles', kind: 'shift', file: 1 });
  expect(text).not.toMatch(/trial/i);

  // back to the title, with its button
  await page.click('.trial-back');
  await page.waitForFunction(() => window.__hts!.mode() === 'title');
  expect(await stored(page)).toBe(end.tick);

  // the full game: imported into slot 2, it goes on from the same state, with no card, and zone 4 can be worked
  await openTitle(page, false);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-key="2:import"]')]);
  await chooser.setFiles(file);
  await expect(page.locator('.dialog:not(.hidden)')).toContainText(say('dlg.imported', { n: 2 }));
  await page.click('.dialog-btn[data-answer="close"]');
  await page.evaluate(() => window.__hts!.freeze(true));
  await clockIn(page, '[data-key="2:play"]');
  expect(await page.evaluate(() => window.__hts!.begun())).toMatchObject({ hash, tick: end.tick, fromBackup: false });
  await page.evaluate(() => window.__hts!.overlay('none'));
  await frames(page, CEREMONY.credit + 3, 10);
  expect((await state(page)).tick).toBeGreaterThan(end.tick);
  await expect(page.locator('.screen.trial')).toHaveCount(0);
  const worked = await page.evaluate(() => {
    const h = window.__hts!;
    const all = h.tiles(Array.from({ length: 65536 }, (_, i) => i));
    const t = all.findIndex((r) => r[3] === 4 && r[0] > 50 && r[4] === 1);
    if (t < 0) throw new Error('no open tile in zone 4');
    return { was: all[t][0], now: h.thinTile(0.5, t, 'hand').rem };
  });
  expect(worked.now).toBeLessThan(worked.was);

  // the trial again: Continue on the shift that ended shows its card, and leaves it as it is
  await openTitle(page);
  await clockIn(page, '[data-key="1:play"]');
  await expect(page.locator(CARD)).toBeVisible();
  await page.waitForTimeout(400);
  expect(await hashOf(page)).toBe(hash);
  expect((await state(page)).screen).toBe('trial');
  await atRest(page);
  // and a new shift can be started at will, with no card
  await page.click('.trial-back');
  await page.waitForFunction(() => window.__hts!.mode() === 'title');
  await clockIn(page, '.title-btn.new');
  await page.waitForTimeout(300);
  expect((await state(page)).screen).toBeNull();
  await expect(page.locator(CARD)).toHaveCount(0);
  expect((await state(page)).context).toBe('play');
});

test('without the flag the same certificate shows no card, and the title no line about a trial', async ({ page }) => {
  await openTitle(page, false);
  await expect(page.locator('.title-trial')).toHaveCount(0);
  await threeZones(page, false);
  await certify(page);
  const at = (await state(page)).tick;
  await frames(page, CEREMONY.credit + 8, 10);
  const now = await state(page);
  expect(now.tick).toBeGreaterThan(at + 60 * CEREMONY.credit);
  expect(now).toMatchObject({ screen: null, context: 'play' });
  await expect(page.locator('.screen.trial')).toHaveCount(0);
});

test("the title of the trial build says what it is in one line, in both languages, and the card is said again in the player's", async ({ page }) => {
  await openTitle(page);
  const line = page.locator('.title-trial');
  await expect(line).toHaveText(say('trial.line', { n: TRIAL_ZONES }));
  await page.evaluate(() => window.__hts!.locale('tr'));
  await expect(line).toHaveText(say('trial.line', { n: TRIAL_ZONES }, TR));
  await threeZones(page);
  await page.evaluate(() => window.__hts!.locale('tr'));
  await certify(page);
  await untilCard(page);
  await expect(page.locator('.trial-title')).toHaveText(TR['trial.over']);
  await page.evaluate(() => window.__hts!.locale('en'));
  await expect(page.locator('.trial-title')).toHaveText(EN['trial.over']);
});

test('with the pad: the focus is on Export and A presses it, B and Menu do nothing, and the second button goes back to the title', async ({ page }) => {
  await page.addInitScript(plugInPad);
  await threeZones(page);
  await certify(page);
  await untilCard(page);
  await padWake(page);
  await expect(page.locator('.trial-export')).toBeFocused();
  const [download] = await Promise.all([page.waitForEvent('download'), padPress(page, PAD.A)]);
  expect(download.suggestedFilename()).toMatch(/^hold-the-sprinkles-slot-1-0h30m\.json$/);
  const { tick } = await state(page);
  for (const b of [PAD.B, PAD.MENU, PAD.VIEW, PAD.X, PAD.Y, PAD.RT]) {
    await padPress(page, b);
    await frames(page, 0.2);
    expect(await state(page), `button ${b}`).toMatchObject({ tick, screen: 'trial', overlay: 'none' });
  }
  await padPress(page, PAD.RIGHT);
  await expect(page.locator('.trial-back')).toBeFocused();
  await padPress(page, PAD.A);
  await page.waitForFunction(() => window.__hts!.mode() === 'title');
});

test('with the disk full the card says that the shift is not kept, leaving asks first, and once there is room it is saved on the way out', async ({ page }) => {
  await threeZones(page);
  if (!(await page.evaluate(() => window.__hts!.save()))) throw new Error('the save failed');
  await fullDisk(page, true);
  await certify(page);
  await untilCard(page);
  const kept = page.locator(`${CARD} .trial-kept`);
  await expect(kept).toHaveText(say('pause.savesFull'));
  await expect(kept).toHaveClass(/\bwarn\b/);
  const { tick } = await state(page);
  await page.click('.trial-back');
  const question = page.locator('#ui > .dialog:not(.hidden)');
  await expect(question).toBeVisible();
  // thought better of: the card again, by Escape too
  await question.locator('[data-answer="cancel"]').click();
  await expect(page.locator(CARD)).toBeVisible();
  await page.click('.trial-back');
  await expect(question).toBeVisible();
  await page.keyboard.press('Escape');
  await frames(page, 0.2);
  await expect(question).toHaveCount(0);
  await expect(page.locator(CARD)).toBeVisible();
  expect(await state(page)).toMatchObject({ tick, screen: 'trial', overlay: 'none' });
  // room again: nothing asked, and it is all there
  await fullDisk(page, false);
  await page.click('.trial-back');
  await page.waitForFunction(() => window.__hts!.mode() === 'title');
  expect(await stored(page)).toBe(tick);
});

test('a shift from the full game already past zone 3 opens on the card, as it was: nothing credited, nothing written, and it exports', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-10T09:00:00Z') });
  await openTitle(page, false);
  await clockIn(page, '.title-btn.new');
  const was = await page.evaluate(async () => {
    const h = window.__hts!;
    h.freeze(true);
    const f = h.fixture('2h');
    if (!(await h.save())) throw new Error('the save failed');
    return { ...f, at: h.saving()!.lastSavedAt };
  });
  /** The slot's records, as text. */
  const slot = (): Promise<string> =>
    page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>((ok, no) => {
        const r = indexedDB.open('hold-the-sprinkles');
        r.onsuccess = () => ok(r.result);
        r.onerror = () => no(r.error);
      });
      const st = db.transaction('saves').objectStore('saves');
      const all = <T,>(r: IDBRequest<T>): Promise<T> => new Promise((ok, no) => {
        r.onsuccess = () => ok(r.result);
        r.onerror = () => no(r.error);
      });
      const [keys, values] = await Promise.all([all(st.getAllKeys()), all(st.getAll())]);
      db.close();
      const parts = await Promise.all(
        values.map(async (v: unknown) => {
          const out: string[] = [];
          const walk = async (x: unknown): Promise<void> => {
            if (x instanceof Blob) x = await x.arrayBuffer();
            if (ArrayBuffer.isView(x) || x instanceof ArrayBuffer) {
              const bytes = x instanceof ArrayBuffer ? x : (x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength) as ArrayBuffer);
              out.push([...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].join(','));
            } else if (x !== null && typeof x === 'object') {
              for (const [k, y] of Object.entries(x)) {
                out.push(k);
                await walk(y);
              }
            } else out.push(String(x));
          };
          await walk(v);
          return out.join('|');
        }),
      );
      return keys.map((k, i) => `${String(k)}: ${parts[i]}`).join('\n');
    });
  // the page is left behind, not hidden: an hour later the trial opens the same shift
  await openTitle(page);
  const before = await slot();
  expect(before.length).toBeGreaterThan(200);
  await page.clock.setSystemTime(was.at + 3600_000);
  await clockIn(page, '.title-btn.continue');
  await expect(page.locator(CARD)).toBeVisible();
  expect(await hashOf(page), 'no time away').toBe(was.hash);
  expect(await state(page)).toMatchObject({ tick: was.tick, screen: 'trial' });
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('.trial-export')]);
  expect(download.suggestedFilename()).toMatch(/^hold-the-sprinkles-slot-1-2h00m\.json$/);
  await page.click('.trial-back');
  await page.waitForFunction(() => window.__hts!.mode() === 'title');
  expect(await slot(), 'the slot as it was').toBe(before);
});

test('time away that brings the certificate on credit: first the receipt of it, then the card', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-10T09:00:00Z') });
  await threeZones(page);
  // the crew have just finished the third zone, and the wages have all been spent
  const at = await page.evaluate(
    async ({ ids, mc, share }) => {
      const h = window.__hts!;
      const st = (): St => h.state() as unknown as St;
      try {
        h.crewRemove(share - st().removed);
      } catch {
        // (it says there are no more: that is what is wanted)
      }
      for (let more = true; more; ) {
        more = false;
        for (const item of ids) if (h.command({ t: 'buy', item })) more = true;
      }
      if (st().money >= mc) throw new Error('the wages were not spent');
      if (!(await h.save())) throw new Error('the save failed');
      return h.saving()!.lastSavedAt;
    },
    { ids: CATALOG.map((r) => r.id).filter((id) => id !== 'paper.cert'), mc: CERT_4, share: Math.ceil(TOTAL_SPRINKLES * ZONES.filter((z) => z.id <= TRIAL_ZONES).reduce((a, z) => a + z.share, 0)) + 10 },
  );
  await openTitle(page);
  await page.clock.setSystemTime(at + 20 * 60_000);
  await page.evaluate(() => window.__hts!.freeze(true));
  await clockIn(page, '.title-btn.continue');
  await frames(page, 0.5);
  expect((await state(page)).screen).toBe('away');
  expect((await state(page)).levels['paper.cert']).toBe(3);
  expect((await state(page)).debt).toBeGreaterThan(0);
  // it waits for as long as the receipt is read
  await frames(page, 12, 10);
  expect((await state(page)).screen).toBe('away');
  await page.click('.screen.away .away-close');
  await expect.poll(async () => await state(page)).toMatchObject({ screen: null, context: 'play' });
  await untilCard(page);
  expect((await state(page)).screen).toBe('trial');
});

test('a pour under way when the ceremony is over is finished before the card comes', async ({ page }) => {
  await threeZones(page);
  await certify(page);
  // a moment before the card is due the player reaches the chute with the pour key down: a frame a tick
  await page.evaluate(
    ({ wait, u, v }) => {
      window.__hts!.advance(wait, 20, { noDraw: true });
      window.__hts!.teleport(u, v);
    },
    { wait: CEREMONY.bought - 0.1, u: (CHUTE.x + 1) / R_MAJOR, v: (CHUTE.y + 0.7) / R_TUBE },
  );
  await page.keyboard.down('KeyE');
  const ran = await page.evaluate(() => {
    const h = window.__hts!;
    const out: { pouring: boolean; over: boolean }[] = [];
    for (let i = 0; i < 120; i++) {
      h.advance(1 / 60, 60, { noDraw: true });
      out.push({ pouring: (h.state() as unknown as { pouring: boolean }).pouring, over: document.querySelector('.hud')!.classList.contains('title-open') });
    }
    return out;
  });
  await page.keyboard.up('KeyE');
  const due = 6;
  const from = ran.findIndex((f) => f.pouring);
  const until = ran.findLastIndex((f) => f.pouring);
  const end = ran.findIndex((f) => f.over);
  expect(from, 'poured from before the card was due').toBeGreaterThanOrEqual(0);
  expect(from).toBeLessThan(due);
  expect(until, 'and past it').toBeGreaterThan(due);
  expect(end, 'the end waited').toBeGreaterThan(until);
  expect(end - until, 'and came right after').toBeLessThan(30);
  await expect(page.locator(CARD)).toBeVisible();
});

test('at the largest text size the card at its longest is all there, or scrolls to it, and its buttons stay apart', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await threeZones(page);
  await page.evaluate(() => {
    window.__hts!.settings({ textScale: 150 });
    window.__hts!.locale('pseudo');
  });
  await fullDisk(page, true);
  await certify(page);
  await untilCard(page);
  await Promise.all([page.waitForEvent('download'), page.click('.trial-export')]);
  await expect(page.locator('.trial-said')).toBeVisible();
  const { problems } = await reach(page, CARD);
  expect([...problems, ...(await layoutProblems(page))]).toEqual([]);
  // the last button is reached with the keyboard (what stands below the fold is scrolled to on the way), in view
  for (let i = 0; i < 10 && !(await page.locator('.trial-back').evaluate((e) => e === document.activeElement)); i++) {
    await page.keyboard.press('KeyD');
    await frames(page, 0.1);
  }
  await expect(page.locator('.trial-back')).toBeFocused();
  expect(await focusInView(page)).toEqual([]);
});
