// Saves in the browser, through the title screen and real clicks: a shift is
// saved in its slot and continues exactly after a reload; a page closed in the
// middle of play loses nothing; a damaged save is
// reported and its newest good backup offered, the damaged copy kept, also in a
// slot that has lost its index; a slot the browser will not hand over is not
// taken for an empty one; a slot open in another tab is refused; a shift goes out
// to a file and comes back into another slot; clearing asks first; without
// storage the title says so and export still works; a shift that cannot be saved
// is not left without asking; a database closed under an open shift is opened
// again; the run log comes out of the Time Clock as CSV. The test hooks only
// stage (work done through the rules, a byte spoiled on the disk) and observe;
// every choice is a click or a key.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';
import { lockName } from '../../src/app/slots.ts';
import { BTN_USE } from '../../src/sim/index.ts';
import { BUDGETS, median, record } from '../../tools/budgets.ts';
import { expect, fullDisk, layoutProblems, test, unreadable } from './fixtures.ts';
import { painting } from './paint.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page and the saves.
test.use({ paint: 'looked at' });

const OUT = 'artifacts/screens';
const fill = (s: string, vars: Record<string, string | number>): string => s.replace(/\{(\w+)\}/g, (_m, k: string) => String(vars[k]));

async function openTitle(page: Page, url = './?test=1&preset=test'): Promise<void> {
  await page.goto(url);
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
}

async function clockIn(page: Page, selector: string): Promise<void> {
  await page.click(selector);
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
}

/** Work a little through the rules with the display clock stopped (pluck, walk), and return where the shift stands then. */
async function work(page: Page): Promise<{ hash: string; tick: number; remaining: number }> {
  return page.evaluate((use) => {
    const h = window.__hts!;
    h.freeze(true);
    for (let i = 0; i < 5; i++) {
      const t = h.nearestTarget();
      if (!t) break;
      h.look(t.yaw, t.pitch);
      h.play(22, { aimYaw: t.yaw, aimPitch: t.pitch, buttons: use }, 0);
    }
    h.stepTicks(90, { mf: 1 });
    const s = h.state();
    return { hash: h.hash(), tick: s.tick as number, remaining: s.remaining as number };
  }, BTN_USE);
}

/** The same, saved; returns the state's hash. */
async function workAndSave(page: Page): Promise<string> {
  const { hash } = await work(page);
  if (!(await page.evaluate(() => window.__hts!.save()))) throw new Error('the save failed');
  return hash;
}

/** Take a break with real input (the browser's own pointer release, or Escape). */
async function takeBreak(page: Page): Promise<void> {
  const locked = await page.evaluate(() => window.__hts!.state().locked as boolean);
  if (locked) await page.evaluate(() => document.exitPointerLock());
  else await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__hts!.state().overlay === 'resume');
}

/** Take a break and clock out from the break card. */
async function clockOut(page: Page): Promise<void> {
  await takeBreak(page);
  await page.click('.overlay-action[data-pause="leave"]');
  await page.waitForFunction(() => window.__hts!.mode() === 'title');
}


const cards = (page: Page) => page.evaluate(() => window.__hts!.cards());
const dialog = (page: Page) => page.locator('.dialog:not(.hidden)');

/** Count the page's requests for persistent storage (asking whether it is granted counts too). */
async function watchPersist(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __persistAsked: number };
    w.__persistAsked = 0;
    const sm = navigator.storage as StorageManager | undefined;
    if (!sm) return;
    const persist = sm.persist.bind(sm);
    const persisted = sm.persisted.bind(sm);
    sm.persist = () => {
      w.__persistAsked++;
      return persist();
    };
    sm.persisted = () => {
      w.__persistAsked++;
      return persisted();
    };
  });
}
const persistAsked = (page: Page) => page.evaluate(() => (window as unknown as { __persistAsked: number }).__persistAsked);

test('a shift is saved in its slot and continues exactly where it was after a reload @check', async ({ page }) => {
  await watchPersist(page);
  await openTitle(page);
  expect((await cards(page)).map((c) => c.state)).toEqual(['empty', 'empty', 'empty']);
  await expect(page.locator('.title-btn.continue')).toBeHidden();
  expect(await persistAsked(page)).toBe(0); // not at boot: on the click that starts a shift
  await clockIn(page, '.title-btn.new');
  expect(await persistAsked(page)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__hts!.slot())).toBe(1);
  const hash = await workAndSave(page);
  const saved = await page.evaluate(() => ({ tick: window.__hts!.state().tick as number, removed: window.__hts!.state().removed as number }));
  expect(saved.removed).toBeGreaterThan(0);
  const saving = await page.evaluate(() => window.__hts!.saving());
  expect(saving).toMatchObject({ stored: true, trouble: null });
  expect(saving!.saves).toBeGreaterThanOrEqual(2); // the new shift at once, then this one

  await page.reload();
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
  const after = await cards(page);
  expect(after[0]).toMatchObject({ state: 'ok', tick: saved.tick, remaining: 31_415_926 - saved.removed });
  expect(after[1].state).toBe('empty');
  await expect(page.locator('.title-btn.continue')).toBeVisible();
  await clockIn(page, '.title-btn.continue');
  // the state as it came out of the save (the game runs on from there at once)
  expect(await page.evaluate(() => window.__hts!.begun())).toEqual({ tick: saved.tick, hash, fromBackup: false });
});

test('a page closed, loaded again or sent elsewhere in the middle of play loses nothing done since the last save', async ({ page, context }) => {
  await openTitle(page);
  await clockIn(page, '.title-btn.new');
  await workAndSave(page);
  let p = page;
  for (const way of ['closed', 'loaded again', 'sent elsewhere', 'closed with the disk full'] as const) {
    const saved = (await p.evaluate(() => window.__hts!.saving()))!.ticks.main!;
    const now = await work(p);
    expect(now.tick, way).toBeGreaterThan(saved);
    if (way.endsWith('full')) {
      await fullDisk(p, true);
      expect(await p.evaluate(() => window.__hts!.save())).toBe(false);
    }
    // for real: the page goes as it would under a player's hand, with nothing waited for
    if (way.startsWith('closed')) {
      await p.close();
      p = await context.newPage();
    } else if (way === 'loaded again') await p.reload();
    else await p.goto('about:blank');
    await openTitle(p);
    expect((await cards(p))[0], way).toMatchObject({ state: 'ok', tick: now.tick, remaining: now.remaining });
    await clockIn(p, '.title-btn.continue');
    expect(await p.evaluate(() => window.__hts!.begun()), way).toEqual({ tick: now.tick, hash: now.hash, fromBackup: false });
    // the shift goes on from there, and its next save leaves nothing lying about
    await workAndSave(p);
    expect(await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('hts.closing'))), way).toEqual([]);
  }
});

test('an autosave keeps the main thread at most 8 ms at a stretch (median of several saves) @budget', async ({ page }) => {
  // Software rendering shares the cores with the page here, so a stretch can be stretched by the
  // machine; as the brief says, a browser timing fails only when it misses by more than double,
  // and a smaller miss is written down in docs/KNOWN_ISSUES.md. The Node figures: tests/budgets.
  // Tagged @budget: verify times it alone, on one worker, after the other browser tests (D88).
  const BUDGET = BUDGETS.autosave.most;
  const lastBlock = async (): Promise<number> => (await page.evaluate(() => window.__hts!.saving()))!.lastBlockMs;
  await openTitle(page);
  await painting(page, true); // (a save shares the machine with the picture)
  // the title prepares the untouched world's parts in the background; a player reads it for longer than that
  await page.waitForFunction(() => window.__hts!.savePartsReady());
  const first: number[] = [];
  for (let slot = 1; slot <= 3; slot++) {
    await clockIn(page, '.title-btn.new');
    await page.waitForFunction(() => (window.__hts!.saving()?.saves ?? 0) >= 1);
    first.push(await lastBlock());
    if (slot < 3) await clockOut(page);
  }
  const later: number[] = [];
  for (let i = 0; i < 5; i++) {
    await workAndSave(page);
    later.push(await lastBlock());
  }
  const fmt = (xs: number[]): string => `median ${median(xs).toFixed(2)} ms (${xs.map((x) => x.toFixed(2)).join(', ')})`;
  // (the row of the budgets' table: the slower of the two)
  record('autosave', median(first) > median(later) ? first : later);
  console.log(`first save of a new shift: ${fmt(first)}; later saves: ${fmt(later)}`);
  for (const [what, xs] of [['first save of a new shift', first], ['later saves', later]] as const) {
    if (median(xs) > BUDGET) test.info().annotations.push({ type: 'budget miss (record it in docs/KNOWN_ISSUES.md)', description: `${what}: ${fmt(xs)}` });
    expect(median(xs)).toBeLessThanOrEqual(2 * BUDGET);
  }
});

test('the shift is saved soon after a purchase and after a milestone, and at once when the page is hidden', async ({ page }) => {
  await openTitle(page);
  await clockIn(page, '.title-btn.new');
  await page.waitForFunction(() => (window.__hts!.saving()?.saves ?? 0) >= 1);
  const saves = async (): Promise<number> => (await page.evaluate(() => window.__hts!.saving()))!.saves;
  // a purchase with a click at the Supply Locker: saved within 1.5 s of play, long before the 30 s autosave
  const beforeBuy = await saves();
  await page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    h.grant(5_000_000);
    h.screen('catalog');
    h.advance(0.1, 10);
  });
  await page.click('.screen.catalog [data-item="tweezers.speed"] .cat-buy');
  await page.evaluate(() => window.__hts!.advance(2, 10)); // two seconds of play, ten frames a second
  await page.waitForFunction((n) => window.__hts!.saving()!.saves > n, beforeBuy);
  expect(await page.evaluate(() => (window.__hts!.state().levels as Record<string, number>)['tweezers.speed'])).toBe(1);
  // the first milestone (1,000 removed): saved soon after as well
  const beforeMilestone = await saves();
  await page.evaluate(() => {
    const h = window.__hts!;
    h.crewRemove(1000);
    h.advance(2, 10);
  });
  await page.waitForFunction((n) => window.__hts!.saving()!.saves > n, beforeMilestone);
  expect(await page.evaluate(() => window.__hts!.state().milestones)).toBe(1);
  // work without a save, then the page is hidden: the work is saved at once
  const tick = await page.evaluate(() => {
    const h = window.__hts!;
    h.stepTicks(240, { mf: 1 });
    return h.state().tick as number;
  });
  const beforeHide = await saves();
  expect((await page.evaluate(() => window.__hts!.saving()))!.ticks.main).toBeLessThan(tick);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForFunction((n) => window.__hts!.saving()!.saves > n, beforeHide);
  expect((await page.evaluate(() => window.__hts!.saving()))!.ticks.main).toBe(tick);
});

test('a damaged save is reported in plain words, the newest good backup is offered, and the damaged copy is kept', async ({ page }) => {
  await openTitle(page);
  await clockIn(page, '.title-btn.new');
  await workAndSave(page);
  const second = await workAndSave(page);
  await clockOut(page);
  // the newest save goes bad on the disk: one byte of one region, the checksums as they were
  expect(await page.evaluate(() => window.__hts!.damage(1))).toBe(true);
  await page.evaluate(() => window.__hts!.refresh());
  expect((await cards(page))[0]).toMatchObject({ state: 'damaged', why: 'checksum' });
  await expect(page.locator('.timecard[data-slot="1"] .tc-stamp')).toHaveText(EN['card.damaged']);
  await expect(page.locator('.title-btn.continue')).toBeHidden();

  await page.click('[data-key="1:play"]');
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page)).toContainText(EN['why.checksum']);
  await expect(dialog(page)).toContainText(EN['dlg.kept']);
  await page.click('.dialog-btn[data-answer="backup"]');
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  // the newest good backup is the save before the clock-out save, which held the same state
  expect(await page.evaluate(() => window.__hts!.begun())).toMatchObject({ hash: second, fromBackup: true });
  await expect(page.locator('.hint')).toHaveText(EN['hud.loadedBackup']);
  expect(await page.evaluate(() => window.__hts!.stored())).toContain('1/damaged');

  // back on the title the slot is good again, and the damaged copy can still be taken away
  await clockOut(page);
  expect((await cards(page))[0]).toMatchObject({ state: 'ok', hasDamaged: true });
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-key="1:exportDamaged"]')]);
  expect(download.suggestedFilename()).toMatch(/^hold-the-sprinkles-slot-1-damaged-.*\.json$/);
});

test('a slot that has lost its index is damaged, not empty: a good save is offered, New shift leaves spoiled ones alone, and they can be taken away', async ({ page }) => {
  await openTitle(page);
  await clockIn(page, '.title-btn.new');
  const first = await workAndSave(page);
  await workAndSave(page);
  await clockOut(page);
  const inSlot = () => page.evaluate(async () => (await window.__hts!.stored())!.filter((k) => k.startsWith('1/')));
  const lose = (...parts: ('a' | 'b' | 'stage' | 'session' | 'meta')[]) =>
    page.evaluate(async (which) => {
      for (const p of which) await window.__hts!.damage(1, p);
      await window.__hts!.refresh();
    }, parts);
  const kept = (await inSlot()).filter((k) => k !== '1/meta');
  expect(kept).toEqual(['1/a', '1/b', '1/session', '1/stage']);

  // only the index is lost: no save failed, so none is said to be kept, and the newest is the one to take away
  await lose('meta');
  expect((await cards(page))[0]).toMatchObject({ state: 'damaged', why: 'index' });
  await page.click('[data-key="1:play"]');
  await expect(dialog(page)).toContainText(EN['why.index']);
  await expect(dialog(page)).not.toContainText(EN['dlg.kept']);
  const [whole] = await Promise.all([page.waitForEvent('download'), page.click('.dialog-btn[data-answer="export"]')]);
  expect(whole.suggestedFilename()).toMatch(/^hold-the-sprinkles-slot-1-\d+h\d+m\.json$/);

  // every save spoiled as well: the slot says so, and keeps them
  await lose('a', 'b', 'stage', 'session');
  expect((await cards(page))[0]).toMatchObject({ state: 'damaged', why: 'index' });
  await expect(page.locator('.timecard[data-slot="1"] .tc-stamp')).toHaveText(EN['card.damaged']);
  await clockIn(page, '.title-btn.new');
  expect(await page.evaluate(() => window.__hts!.slot())).toBe(2);
  expect(await page.evaluate(() => window.__hts!.begun())).toMatchObject({ fromBackup: false });
  expect(await page.evaluate(() => window.__hts!.hash())).not.toBe(first);
  await clockOut(page);
  expect((await cards(page)).map((c) => c.state)).toEqual(['damaged', 'ok', 'empty']);
  expect(await inSlot()).toEqual(kept);
  await page.click('[data-key="1:play"]');
  await expect(dialog(page)).toContainText(EN['why.index']);
  await expect(dialog(page)).toContainText(EN['dlg.noBackup']);
  const [spoiled] = await Promise.all([page.waitForEvent('download'), page.click('.dialog-btn[data-answer="export"]')]);
  expect(spoiled.suggestedFilename()).toMatch(/^hold-the-sprinkles-slot-1-damaged-.*\.json$/);
  expect(await inSlot()).toEqual(kept);
});

test('a slot the browser will not hand over is not called empty: New shift leaves it alone, the save before the newest is offered, and read again it is the shift as it was', async ({ page }) => {
  await openTitle(page);
  await clockIn(page, '.title-btn.new');
  await workAndSave(page);
  const last = await workAndSave(page);
  await clockOut(page);
  const slot = page.locator('.timecard[data-slot="1"]');
  const { tick } = (await cards(page))[0];
  const newest = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const open = indexedDB.open('hold-the-sprinkles');
        open.onsuccess = () => {
          const index = open.result.transaction('saves').objectStore('saves').get('1/meta');
          index.onsuccess = () => {
            open.result.close();
            resolve(`1/${(index.result as { main: string }).main}`);
          };
        };
      }),
  );

  // none of it can be read: the card says so and offers nothing it cannot give, in both languages
  await unreadable(page, '1/');
  await page.evaluate(() => window.__hts!.refresh());
  expect((await cards(page)).map((c) => [c.state, c.why])).toEqual([['damaged', 'unread'], ['empty', null], ['empty', null]]);
  await expect(page.locator('.title-btn.continue')).toBeHidden();
  for (const [locale, words] of [['tr', TR], ['en', EN]] as const) {
    await page.click(`.title-lang [data-locale="${locale}"]`);
    await expect(slot.locator('.tc-stamp')).toHaveText(words['card.unread']);
    await expect(slot.locator('.tc-note')).toHaveText(words['card.unreadNote']);
    expect(await layoutProblems(page)).toEqual([]);
  }
  await expect(slot.locator('[data-action="export"], [data-action="exportDamaged"]')).toHaveCount(0);
  await page.click('[data-key="1:play"]');
  await expect(dialog(page)).toContainText(fill(EN['dlg.unread'], { n: 1 }));
  await page.click('.dialog-btn[data-answer="close"]');
  await clockIn(page, '.title-btn.new');
  expect(await page.evaluate(() => window.__hts!.slot())).toBe(2);
  await clockOut(page);

  // only the newest save cannot: the one before it is offered, what that gives up is said, and it can be taken away
  await unreadable(page, newest);
  await page.evaluate(() => window.__hts!.refresh());
  expect((await cards(page))[0]).toMatchObject({ state: 'damaged', why: 'unread', tick });
  await page.click('[data-key="1:play"]');
  await expect(dialog(page)).toContainText(EN['why.unread']);
  await expect(dialog(page)).toContainText(EN['dlg.unreadTip']);
  await expect(dialog(page)).not.toContainText(EN['dlg.kept']);
  await expect(page.locator('.dialog-btn[data-answer="backup"]')).toBeVisible();
  expect(await layoutProblems(page)).toEqual([]);
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('.dialog-btn[data-answer="export"]')]);
  expect(file.suggestedFilename()).toMatch(/^hold-the-sprinkles-slot-1-\d+h\d+m\.json$/);

  // the page loaded again, the browser hands it over: nothing was written over it
  await page.reload();
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
  expect((await cards(page))[0]).toMatchObject({ state: 'ok', tick });
  await clockIn(page, '[data-key="1:play"]');
  expect(await page.evaluate(() => window.__hts!.begun())).toMatchObject({ hash: last, fromBackup: false });
});

test('a slot open in another tab is refused with a plain message, and New shift takes the next free slot', async ({ page, context }) => {
  await openTitle(page);
  const other = await context.newPage();
  await openTitle(other);
  await clockIn(page, '.title-btn.new');
  // the other tab still shows slot 1 free; its click finds it taken
  await other.click('[data-key="1:play"]');
  await expect(dialog(other)).toContainText(fill(EN['dlg.busy'], { n: 1 }));
  await other.click('.dialog-btn[data-answer="close"]');
  await expect(other.locator('.timecard[data-slot="1"] .tc-busy')).toHaveText(EN['card.busy']);
  await expect(other.locator('[data-key="1:play"]')).toBeDisabled();
  expect((await cards(other))[0].busy).toBe(true);
  await clockIn(other, '.title-btn.new');
  expect(await other.evaluate(() => window.__hts!.slot())).toBe(2);
  // once the first tab clocks out the slot is free again
  await clockOut(page);
  await other.evaluate(() => window.__hts!.save());
  expect((await cards(page))[1]).toMatchObject({ state: 'ok', busy: true });
  await other.close();
});

test.describe(() => {
  // the browser's own grant is the point here; the lock is given back at once (D120)
  test.use({ shellLock: true });

  test('a pointer the browser grants after the busy message came up is given back at once, so the message can be answered', async ({ page }) => {
    // The race the two-tab test met now and then, made certain: the browser refuses the first request
    // for the pointer at once (unaccelerated movement is not supported) and reports it with an error
    // event too, and grants the plain request only once the busy message is up. Slot 1 is held through
    // its Web Lock by the page itself, as another tab would hold it.
    await page.addInitScript(() => {
      const w = window as unknown as { __grant: string };
      w.__grant = 'none';
      const real = Element.prototype.requestPointerLock;
      const shown = (): boolean => document.querySelector('.dialog:not(.hidden)') !== null;
      Element.prototype.requestPointerLock = function (this: Element, opts?: { unadjustedMovement?: boolean }): Promise<void> {
        if (opts?.unadjustedMovement) {
          queueMicrotask(() => document.dispatchEvent(new Event('pointerlockerror')));
          return Promise.reject(new DOMException('unadjusted movement is not supported here', 'NotSupportedError'));
        }
        return new Promise<void>((resolve, reject) => {
          const go = (): void => {
            w.__grant = 'asked';
            Promise.resolve(real.call(this)).then(
              () => {
                w.__grant = 'granted';
                resolve();
              },
              (e: unknown) => {
                w.__grant = 'refused';
                reject(e as Error);
              },
            );
          };
          if (shown()) return go();
          const mo = new MutationObserver(() => {
            if (!shown()) return;
            mo.disconnect();
            go();
          });
          mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
        });
      } as typeof Element.prototype.requestPointerLock;
    });
    await openTitle(page);
    await page.evaluate((name) => {
      void navigator.locks.request(name, () => new Promise<void>(() => undefined));
    }, lockName(1));
    await page.click('[data-key="1:play"]');
    await expect(dialog(page)).toContainText(fill(EN['dlg.busy'], { n: 1 }));
    await page.waitForFunction(() => ['granted', 'refused'].includes((window as unknown as { __grant: string }).__grant));
    expect(await page.evaluate(() => (window as unknown as { __grant: string }).__grant), 'the browser granted the late request').toBe('granted');
    await expect.poll(() => page.evaluate(() => document.pointerLockElement === null)).toBe(true);
    // a click waits for two still frames, and the shell's emulated lock leaves some that take many seconds (D120)
    await page.click('.dialog-btn[data-answer="close"]', { timeout: 60_000 });
    await expect(dialog(page)).toBeHidden();
    expect(await page.evaluate(() => window.__hts!.mode())).toBe('title');
  });
});

test('a shift exported to a file comes back into another slot the same; importing over a shift asks first', async ({ page }, testInfo) => {
  await openTitle(page);
  await clockIn(page, '.title-btn.new');
  const hash = await workAndSave(page);
  await clockOut(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-key="1:export"]')]);
  expect(download.suggestedFilename()).toMatch(/^hold-the-sprinkles-slot-1-0h00m\.json$/);
  const file = testInfo.outputPath('shift.json');
  await download.saveAs(file);
  expect(JSON.parse(readFileSync(file, 'utf8'))).toMatchObject({ game: 'hold-the-sprinkles', kind: 'shift', file: 1 });

  // into the empty slot 2: no question
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-key="2:import"]')]);
  await chooser.setFiles(file);
  await expect(dialog(page)).toContainText(fill(EN['dlg.imported'], { n: 2 }));
  await page.click('.dialog-btn[data-answer="close"]');
  const now = await cards(page);
  expect(now[1]).toMatchObject({ state: 'ok', tick: now[0].tick });

  // over the shift in slot 1: asked first, and "Cancel" leaves it
  const [again] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-key="1:import"]')]);
  await again.setFiles(file);
  await expect(dialog(page)).toContainText(fill(EN['dlg.import'], { n: 1 }));
  await page.click('.dialog-btn[data-answer="cancel"]');
  await expect(dialog(page)).toBeHidden();

  // a file that is not a save is refused plainly, and slot 3 stays empty
  const junk = testInfo.outputPath('junk.json');
  writeFileSync(junk, JSON.stringify({ hello: 'world' }));
  const [bad] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-key="3:import"]')]);
  await bad.setFiles(junk);
  await expect(dialog(page)).toContainText(EN['dlg.importBad']);
  await page.click('.dialog-btn[data-answer="close"]');
  expect((await cards(page))[2].state).toBe('empty');

  await clockIn(page, '[data-key="2:play"]');
  expect(await page.evaluate(() => window.__hts!.begun())).toMatchObject({ hash, fromBackup: false });
});

test('clearing a slot asks first, and Cancel keeps the shift', async ({ page }) => {
  await openTitle(page);
  await clockIn(page, '.title-btn.new');
  await workAndSave(page);
  await clockOut(page);
  await page.click('[data-key="1:clear"]');
  await expect(dialog(page)).toContainText('Clear slot 1?');
  await page.click('.dialog-btn[data-answer="cancel"]');
  expect((await cards(page))[0].state).toBe('ok');
  await page.click('[data-key="1:clear"]');
  await page.click('.dialog-btn[data-answer="yes"]');
  await page.waitForFunction(() => window.__hts!.cards()[0].state === 'empty');
  expect(await page.evaluate(() => window.__hts!.stored())).toEqual([]);
});

test('without storage the title says so, the shift says so, and export still works', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'indexedDB', { configurable: true, get: () => undefined }));
  await openTitle(page);
  expect(await page.evaluate(() => window.__hts!.info.storage)).toBe(false);
  await expect(page.locator('.title-note.warn')).toHaveText(EN['title.storageOff']);
  await expect(page.locator('[data-key="1:import"]')).toBeDisabled();
  await clockIn(page, '.title-btn.new');
  await expect(page.locator('.hint')).toHaveText(EN['hud.storageOff']);
  await workAndSave(page).catch(() => undefined); // nothing to save into
  expect(await page.evaluate(() => window.__hts!.saving())).toMatchObject({ stored: false });
  const locked = await page.evaluate(() => window.__hts!.state().locked as boolean);
  if (locked) await page.evaluate(() => document.exitPointerLock());
  else await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__hts!.state().overlay === 'resume');
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('.overlay-action[data-pause="export"]')]);
  const text = readFileSync(await download.path(), 'utf8');
  expect(JSON.parse(text)).toMatchObject({ game: 'hold-the-sprinkles', kind: 'shift' });

  // the break card says so, and does not offer to save; clocking out asks first
  await expect(page.locator('.overlay-note')).toHaveText(EN['pause.savesOff']);
  await expect(page.locator('.overlay-action[data-pause="leave"]')).toHaveText(EN['pause.leaveOff']);
  await page.click('.overlay-action[data-pause="leave"]');
  await expect(dialog(page)).toContainText(EN['dlg.unsavedOff']);
  await expect(dialog(page)).toContainText(EN['dlg.unsavedAll']);
  expect(await page.evaluate(() => window.__hts!.mode())).toBe('play');
  await page.click('.dialog-btn[data-answer="leave"]');
  await page.waitForFunction(() => window.__hts!.mode() === 'title');
  expect((await cards(page))[0].state).toBe('empty');
});

test('a shift that cannot be saved is not left without asking: the break card says so, it can be taken away in a file, and Cancel goes back to it', async ({ page }) => {
  await openTitle(page);
  await clockIn(page, '.title-btn.new');
  await workAndSave(page);
  const kept = await page.evaluate(() => window.__hts!.state().tick as number);
  // two minutes and five seconds of work go by, and a save finds the disk full
  await fullDisk(page, true);
  const now = await page.evaluate(async () => {
    const h = window.__hts!;
    h.stepTicks(125 * 60, { mf: 1 });
    if (await h.save()) throw new Error('the save worked');
    return { hash: h.hash(), tick: h.state().tick as number };
  });
  await takeBreak(page);
  const note = page.locator('.overlay-note');
  await expect(note).toHaveText(EN['pause.savesFull']);
  expect(await layoutProblems(page)).toEqual([]);

  // closing the page would lose the work as well: the browser asks first
  const asked: string[] = [];
  page.on('dialog', (d) => {
    asked.push(d.type());
    void d.dismiss();
  });
  await page.close({ runBeforeUnload: true });
  await expect.poll(() => asked).toEqual(['beforeunload']);
  expect(page.isClosed()).toBe(false);

  // Save and clock out: nothing is left, and the question says what would be lost
  const leave = page.locator('.overlay-action[data-pause="leave"]');
  await expect(leave).toHaveText(EN['pause.leave']);
  await leave.click();
  await expect(dialog(page)).toContainText(EN['dlg.unsavedFull']);
  await expect(dialog(page)).toContainText(fill(EN['dlg.unsavedSince'], { time: '2 min 5 s' }));
  await expect(note).toBeHidden(); // the question stands in the card's place
  expect(await layoutProblems(page)).toEqual([]);
  // Export gives the shift as it is now, and the question stays
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('.dialog-btn[data-answer="export"]')]);
  const file = JSON.parse(readFileSync(await download.path(), 'utf8')) as { tick: number };
  expect(file.tick).toBe(now.tick);
  await expect(dialog(page).locator('.said')).toHaveText(fill(EN['dlg.exportedAs'], { file: download.suggestedFilename() }));
  // Escape is Cancel: back on the break card, the shift open and untouched
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
  await expect(note).toBeVisible();
  expect(await page.evaluate(() => ({ mode: window.__hts!.mode(), slot: window.__hts!.slot(), hash: window.__hts!.hash() }))).toEqual({ mode: 'play', slot: 1, hash: now.hash });

  // there is room again: the card has nothing to say, and nobody asks when the page is closed or the shift left
  await fullDisk(page, false);
  expect(await page.evaluate(() => window.__hts!.save())).toBe(true);
  await expect(note).toBeHidden();
  await leave.click();
  await page.waitForFunction(() => window.__hts!.mode() === 'title');
  expect((await cards(page))[0]).toMatchObject({ state: 'ok', tick: now.tick });
  await expect(page.locator('.title-note.warn')).toHaveCount(0);

  // full again, and left all the same: the title says what is the matter, and the slot has what was saved last
  await clockIn(page, '.title-btn.continue');
  await fullDisk(page, true);
  await page.evaluate(() => {
    window.__hts!.freeze(true);
    window.__hts!.stepTicks(600, { mf: 1 });
  });
  await takeBreak(page);
  await leave.click();
  await page.click('.dialog-btn[data-answer="leave"]');
  await page.waitForFunction(() => window.__hts!.mode() === 'title');
  await expect(page.locator('.title-note.warn')).toHaveText(EN['title.storageFull']);
  expect((await cards(page))[0]).toMatchObject({ state: 'ok' });
  expect((await cards(page))[0].tick).toBeGreaterThan(kept);
  expect((await cards(page))[0].tick).toBeLessThan(now.tick + 600);
  await page.close({ runBeforeUnload: true });
  await expect.poll(() => page.isClosed()).toBe(true);
  expect(asked).toEqual(['beforeunload']);
});

test('the browser closes the database under an open shift, its data cleared: it is opened again, and the next save holds the whole shift', async ({ page }) => {
  // (how often the page finds its connection closed)
  await page.addInitScript(() => {
    const w = window as unknown as { __closed: number };
    w.__closed = 0;
    const transaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (this: IDBDatabase, ...args) {
      try {
        return transaction.apply(this, args);
      } catch (e) {
        if ((e as DOMException).name === 'InvalidStateError') w.__closed++;
        throw e;
      }
    };
  });
  const closed = () => page.evaluate(() => (window as unknown as { __closed: number }).__closed);
  await openTitle(page);
  await clockIn(page, '.title-btn.new');
  await workAndSave(page);
  expect(await closed()).toBe(0);

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Storage.clearDataForOrigin', { origin: new URL(page.url()).origin, storageTypes: 'indexeddb' });
  // (workAndSave fails the test when its save does)
  const hash = await workAndSave(page);
  expect(await closed()).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__hts!.saving())).toMatchObject({ trouble: null });
  await clockOut(page);
  await expect(page.locator('.title-note.warn')).toBeHidden();
  await page.reload();
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
  expect((await cards(page)).map((c) => c.state)).toEqual(['ok', 'empty', 'empty']);
  await clockIn(page, '.title-btn.continue');
  expect(await page.evaluate(() => window.__hts!.begun())).toMatchObject({ hash, fromBackup: false });
});

test('the run log comes out of the Time Clock as CSV, one line per purchase and a total each minute', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'play');
  await page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    h.grant(5_000_000);
    if (!h.command({ t: 'buy', item: 'tweezers.speed' })) throw new Error('purchase refused');
    h.advance(0.1, 10); // one frame of the game's own: the purchase reaches the run log
    h.stepTicks(61 * 60, {}); // a minute of play, not drawn
    h.advance(0.1, 10); // the next frame writes the minute's total line
    h.overlay('none');
    h.screen('clock');
  });
  // the Time Clock has two links; before the bell only this one is offered (the receipt is reprinted from the
  // bell on, D176)
  await expect(page.locator('.screen.timeclock .menu-link[data-key="clock.reprint"]')).toBeHidden();
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('.screen.timeclock .menu-link[data-key="clock.exportLog"]')]);
  expect(download.suggestedFilename()).toBe('hold-the-sprinkles-slot-1-run-log-0h01m.csv');
  const lines = readFileSync(await download.path(), 'utf8').trim().split('\n');
  // a header naming every column, the minute's rates by the Time Clock's rows among them (tests/e2e/perf.spec.ts reads them)
  expect(lines[0]).toMatch(/^seconds,shift_time,event,what,level,price_usd,on_credit,bonus_usd,stars,remaining,money_usd,earned_usd,span_s,you_sprinkles_per_s,/);
  expect(lines[0].split(',')).toContain('all_usd_per_min');
  const kinds = lines.slice(1).map((l) => l.split(',')[2]);
  expect(kinds).toContain('session');
  expect(kinds).toContain('buy');
  expect(kinds).toContain('total');
});

test.describe('in a browser set to Turkish', () => {
  test.use({ locale: 'tr-TR' });
  test('the first visit starts in Turkish, and the language can be changed on the title and in settings', async ({ page }) => {
    await openTitle(page);
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('tr');
    await expect(page.locator('.title-btn.new')).toHaveText(TR['title.newShift']);
    await page.click('.title-lang-btn[data-locale="en"]');
    await expect(page.locator('.title-btn.new')).toHaveText(EN['title.newShift']);
    await page.click('.title-btn.settings');
    await page.waitForFunction(() => window.__hts!.openScreen() === 'settings');
    await page.click('.set-row.kind-choice [data-value="tr"]');
    await expect(page.locator('.screen.settings .menu-title')).toHaveText(TR['set.title']);
    expect(await page.evaluate(() => document.documentElement.lang)).toBe('tr');
    // the choice is kept: a reload no longer follows the browser but the setting
    await page.reload();
    await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title');
    await expect(page.locator('.title-btn.new')).toHaveText(TR['title.newShift']);
  });
});

test('the page title follows the language without a reload, and the icon links all resolve (UI-022)', async ({ page, request }) => {
  await openTitle(page);
  await expect(page).toHaveTitle(EN['app.title']);
  expect(EN['app.title']).toBe('Hold the Sprinkles');
  // every icon link answers 200, from a relative path
  const links = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"], link[rel="apple-touch-icon"]')].map((l) => ({ rel: l.rel, sizes: l.sizes.toString(), raw: l.getAttribute('href') ?? '', href: l.href })),
  );
  expect(links.map((l) => l.rel).sort()).toEqual(['apple-touch-icon', 'icon', 'icon']);
  expect(links.some((l) => l.sizes === '32x32')).toBe(true);
  expect(links.some((l) => l.sizes === '180x180')).toBe(true);
  for (const l of links) {
    expect(l.raw.startsWith('/') || l.raw.includes(':')).toBe(false);
    expect((await request.get(l.href)).status(), l.href).toBe(200);
  }
  // the switch on the title screen
  await page.click('.title-lang-btn[data-locale="tr"]');
  await expect(page).toHaveTitle(TR['app.title']);
  expect(TR['app.title']).toBe('Sade Olsun');
  // and in settings, back to English
  await page.click('.title-btn.settings');
  await page.waitForFunction(() => window.__hts!.openScreen() === 'settings');
  await page.click('.set-row.kind-choice [data-value="en"]');
  await expect(page).toHaveTitle(EN['app.title']);
});

test('the title works from the keyboard: arrows and Tab move, Enter presses, Escape goes back', async ({ page }) => {
  await openTitle(page);
  const focused = () => page.evaluate(() => (document.activeElement as HTMLElement | null)?.className ?? '');
  expect(await focused()).toContain('title-btn new');
  await page.keyboard.press('ArrowDown');
  expect(await focused()).toContain('title-btn settings');
  await page.keyboard.press('Tab');
  expect(await focused()).toContain('title-btn credits');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__hts!.openScreen() === 'credits');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__hts!.openScreen() === null);
  expect(await focused()).toContain('title-btn credits');
  // Space presses too, and the language switch relabels everything
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.locale)).toBe('tr');
  await page.keyboard.press('Space');
  await expect(page.locator('.title-btn.new')).toHaveText('Yeni vardiya');
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('tr');
});

for (const locale of ['en', 'tr'] as const) {
  test(`screen: the title, a damaged slot's dialog, settings and credits at 1280 x 800${locale === 'tr' ? ', Turkish' : ''}`, async ({ page }) => {
    mkdirSync(OUT, { recursive: true });
    const suffix = locale === 'tr' ? '-tr' : '';
    await openTitle(page, `./?test=1&preset=high&lang=${locale}`);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/title-empty-1280x800${suffix}.jpg`, type: 'jpeg', quality: 85 });
    expect(await layoutProblems(page)).toEqual([]);

    // a shift on the clock in slot 1, one in slot 2 that went bad
    await clockIn(page, '.title-btn.new');
    await workAndSave(page);
    await clockOut(page);
    await clockIn(page, '[data-key="2:play"]');
    await workAndSave(page);
    await workAndSave(page);
    await clockOut(page);
    await page.evaluate(async () => {
      await window.__hts!.damage(2);
      await window.__hts!.refresh();
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/title-cards-1280x800${suffix}.jpg`, type: 'jpeg', quality: 85 });
    expect(await layoutProblems(page)).toEqual([]);
    // the heads-up display shows nothing over the title, not even the plaque that slot 2's first pluck earned
    // just before the clock-out
    const hudShown = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.hud *')].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => e.className));
    expect(hudShown).toEqual([]);

    await page.click('[data-key="2:play"]');
    await expect(dialog(page)).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${OUT}/title-damaged-dialog-1280x800${suffix}.jpg`, type: 'jpeg', quality: 85 });
    expect(await layoutProblems(page)).toEqual([]);
    await page.click('.dialog-btn[data-answer="cancel"]');

    await page.click('.title-btn.settings');
    await page.waitForFunction(() => window.__hts!.openScreen() === 'settings');
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${OUT}/settings-1280x800${suffix}.jpg`, type: 'jpeg', quality: 85 });
    expect(await layoutProblems(page)).toEqual([]);
    await page.keyboard.press('Escape');

    await page.click('.title-btn.credits');
    await page.waitForFunction(() => window.__hts!.openScreen() === 'credits');
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${OUT}/credits-1280x800${suffix}.jpg`, type: 'jpeg', quality: 85 });
    expect(await layoutProblems(page)).toEqual([]);
  });
}
