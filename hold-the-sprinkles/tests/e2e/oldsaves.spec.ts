// Saves written by earlier builds of the game (tests/fixtures/saves: for format
// 1 and every state schema from 2 to 11, what the last build of each stored in
// IndexedDB and the files it exported, made with its own code), put where this
// build finds them: the records straight into the page's own database before it
// starts, the files through Import with the browser's real file chooser. Each
// opens on a real click with the counter its build reported. A save that cannot
// be brought forward is refused on the title in plain words, in English and in
// Turkish, with its backup offered and nothing in storage changed. The browser's
// clock is set to each save's stamp (no time away), and the test hooks stop the
// display clock, play a few seconds of rules and observe; every choice is a
// click or a key.

import { writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { fromFile, seal, toFile, type SaveRecord } from '../../src/app/save.ts';
import { slotKey } from '../../src/app/slots.ts';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';
import { SAVE_BUILDS, exportedFiles, savePoints, storedRecords, storedRecordsJson, type SavePoint } from '../fixtures/saves/index.ts';
import { expect, test } from './fixtures.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page and the state an old save opens to.
test.use({ paint: 'looked at' });

const fill = (s: string, vars: Record<string, string | number>): string => s.replace(/\{(\w+)\}/g, (_m, k: string) => String(vars[k]));
const counter = (n: number): string => n.toLocaleString('en-US');

/**
 * The browser's clock, set to when the fixtures were saved (1 December 2026,
 * noon UTC); before each clock-in it is put at the save's own stamp, so the
 * shift opens as it was left, with no time away credited (opened weeks later,
 * a save gets the away cap first, as tests/e2e/away.spec.ts shows).
 */
const SAVED = new Date('2026-12-01T12:00:00Z');

async function openTitle(page: Page): Promise<void> {
  await page.goto('./?test=1&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
}

/**
 * Put an earlier build's IndexedDB records into the game's database (the same
 * name, store and version every build has used), from a plain file of the same
 * site with the game not running, then start the game so it finds them as it
 * would after that build: on boot, before the title.
 */
async function putRecords(page: Page, json: string): Promise<void> {
  await page.goto('./icon.svg');
  await page.evaluate(async (text) => {
    const recs = JSON.parse(text, (_k, v: unknown) => {
      const b = v && typeof v === 'object' ? (v as { $bytes?: unknown }).$bytes : undefined;
      return typeof b === 'string' ? Uint8Array.from(atob(b), (c) => c.charCodeAt(0)) : v;
    }) as Record<string, unknown>;
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open('hold-the-sprinkles', 1);
      // a database not made yet is made as every build has made it
      r.onupgradeneeded = () => {
        if (!r.result.objectStoreNames.contains('saves')) r.result.createObjectStore('saves', { keyPath: 'key' });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
    await new Promise<void>((ok, no) => {
      const tx = db.transaction('saves', 'readwrite');
      const store = tx.objectStore('saves');
      store.clear();
      for (const v of Object.values(recs)) store.put(v);
      tx.oncomplete = () => ok();
      tx.onerror = () => no(tx.error);
    });
    db.close();
  }, json);
  await openTitle(page);
}

/** Everything in the page's database, as text, to see that nothing changed. */
const dump = (page: Page) =>
  page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open('hold-the-sprinkles', 1);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
    const all = await new Promise<unknown[]>((ok, no) => {
      const r = db.transaction('saves').objectStore('saves').getAll();
      r.onsuccess = () => ok(r.result as unknown[]);
      r.onerror = () => no(r.error);
    });
    db.close();
    return JSON.stringify(all, (_k, v: unknown) => (v instanceof Uint8Array ? Array.from(v) : v));
  });

/** When an earlier build's records say a slot (or the single save of before the slots) was saved last. */
function savedAtOf(build: string, slot: number | null): number {
  const recs = storedRecords(build);
  if (slot === null) return (recs.get('slot1') as { savedAt: number }).savedAt;
  const meta = recs.get(slotKey(slot, 'meta')) as { main: 'a' | 'b' };
  return (recs.get(slotKey(slot, meta.main)) as { savedAt: number }).savedAt;
}

/** When the page's database says a slot's newest save was made (an import is stamped when it comes in). */
const stampOf = (page: Page, slot: number) =>
  page.evaluate(async (key) => {
    const db = await new Promise<IDBDatabase>((ok, no) => {
      const r = indexedDB.open('hold-the-sprinkles', 1);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
    const rec = await new Promise<{ savedAt: number }>((ok, no) => {
      const r = db.transaction('saves').objectStore('saves').get(key);
      r.onsuccess = () => ok(r.result as { savedAt: number });
      r.onerror = () => no(r.error);
    });
    db.close();
    return rec.savedAt;
  }, slotKey(slot, 'a'));

const cards = (page: Page) => page.evaluate(() => window.__hts!.cards());
const dialog = (page: Page) => page.locator('.dialog:not(.hidden)');

/**
 * Clock in with a click, and see the shift open from the save the old build
 * made (its tick, not a backup) with the counter that build reported, on the
 * HUD too. The display clock is stopped first, so nothing ticks between the
 * click and the look (a later save's crew would take more at once).
 */
async function clockInAt(page: Page, selector: string, at: SavePoint, savedAt: number): Promise<void> {
  await page.clock.setSystemTime(savedAt);
  await page.evaluate(() => window.__hts!.freeze(true));
  await page.click(selector);
  await page.waitForFunction(() => window.__hts!.mode() === 'play');
  expect(await page.evaluate(() => window.__hts!.begun())).toMatchObject({ tick: at.tick, fromBackup: false });
  expect(await page.evaluate(() => window.__hts!.state())).toMatchObject({ tick: at.tick, remaining: at.remaining });
  await page.evaluate(() => window.__hts!.draw());
  await expect(page.locator('.hud-counter .sr-only')).toHaveText(counter(at.remaining));
}

/** Play on a little (five seconds of rules; tests/rules/oldsaves.test.ts plays three minutes on each), the counter never rising; then back to the title with a click. */
async function playOnAndLeave(page: Page, at: SavePoint): Promise<void> {
  const after = await page.evaluate(() => {
    const h = window.__hts!;
    const seen: number[] = [];
    for (let i = 0; i < 5; i++) {
      h.stepTicks(60, {});
      seen.push(h.state().remaining as number);
    }
    h.freeze(false);
    return seen;
  });
  let last = at.remaining;
  for (const n of after) {
    expect(n).toBeLessThanOrEqual(last);
    last = n;
  }
  await clockOut(page);
}

/**
 * Take a break with real input (the browser's own pointer release, or Escape)
 * and clock out from the break card. Left at the click-to-resume prompt (the
 * headless shell refuses the pointer, sometimes after the clock-in has asked
 * for it), a click gets back to work first: Escape does nothing there.
 */
async function clockOut(page: Page): Promise<void> {
  if ((await page.evaluate(() => window.__hts!.state().overlay)) === 'prompt') {
    await page.click('.overlay');
    await page.waitForFunction(() => window.__hts!.state().overlay === 'none');
  }
  const locked = await page.evaluate(() => window.__hts!.state().locked as boolean);
  if (locked) await page.evaluate(() => document.exitPointerLock());
  else await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__hts!.state().overlay === 'resume');
  await page.click('.overlay-action[data-pause="leave"]');
  await page.waitForFunction(() => window.__hts!.mode() === 'title');
}

for (const b of SAVE_BUILDS.filter((x) => x.layout === 'legacy')) {
  // the oldest one runs in `npm run check` (about 15 seconds alone)
  test(`the single save ${b.format === 1 ? 'of format 1' : "of schema 2's first builds"} moves into slot 1 and Continue opens it with its counter${b.format === 1 ? ' @check' : ''}`, async ({ page }) => {
    await page.clock.install({ time: SAVED });
    await putRecords(page, storedRecordsJson(b.name));
    const last = savePoints(b.name).at(-1)!;
    const c = await cards(page);
    expect(c[0]).toMatchObject({ state: 'ok', tick: last.tick, remaining: last.remaining });
    expect(c.slice(1).map((x) => x.state)).toEqual(['empty', 'empty']);
    // moved, not copied: the old keys are gone, slot 1 holds the save and its backup
    const keys = (await page.evaluate(() => window.__hts!.stored()))!;
    expect(keys).not.toContain('slot1');
    expect(keys).not.toContain('slot1.backup');
    expect(keys).toEqual(expect.arrayContaining(['1/a', '1/session', '1/meta']));
    await clockInAt(page, '.title-btn.continue', last, savedAtOf(b.name, null));
    await playOnAndLeave(page, last);
  });
}

for (const [i, b] of SAVE_BUILDS.filter((x) => x.layout === 'slots').entries()) {
  test(`the three slots of schema ${b.schema} (${b.commit}) in IndexedDB show on the title, and Continue and a card open them with their counters`, async ({ page }) => {
    await page.clock.install({ time: SAVED });
    await putRecords(page, storedRecordsJson(b.name));
    const points = savePoints(b.name);
    const c = await cards(page);
    for (const at of points) expect(c[at.slot! - 1], at.name).toMatchObject({ state: 'ok', tick: at.tick, remaining: at.remaining });
    // the newest shift opens from Continue, and one other slot from its card (the first or the second, by turns)
    const newest = points.at(-1)!;
    await clockInAt(page, '.title-btn.continue', newest, savedAtOf(b.name, newest.slot!));
    await playOnAndLeave(page, newest);
    const other = points[i % 2];
    await clockInAt(page, `[data-key="${other.slot}:play"]`, other, savedAtOf(b.name, other.slot!));
    await playOnAndLeave(page, other);
  });
}

// Three files through Import, one per slot (every build's files open in tests/rules/oldsaves.test.ts):
// the oldest build that exported one, the last of schema 4 (its tickets found again in today's table, rows
// and perks paid back), and a shift past the bell whose busbot level is paid back into the fund.
const FILES = (['schema2', 'schema4', 'schema7'] as const).map((name) => {
  const at = savePoints(name).at(-1)!;
  return { name, at, text: exportedFiles(name).find((x) => x.point === at.name)!.text };
});

test(`files exported by schemas 2, 4 and 7 come in through Import and the file chooser, and open with their counters`, async ({ page }, testInfo) => {
  await page.clock.install({ time: SAVED });
  await openTitle(page);
  for (const [j, f] of FILES.entries()) {
    const path = testInfo.outputPath(`${f.name}-${f.at.name}.json`);
    writeFileSync(path, f.text);
    const slot = j + 1;
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click(`[data-key="${slot}:import"]`)]);
    await chooser.setFiles(path);
    await expect(dialog(page)).toContainText(fill(EN['dlg.imported'], { n: slot }));
    await page.click('.dialog-btn[data-answer="close"]');
    expect((await cards(page))[j], f.name).toMatchObject({ state: 'ok', tick: f.at.tick, remaining: f.at.remaining });
  }
  for (const [j, f] of FILES.entries()) {
    await clockInAt(page, `[data-key="${j + 1}:play"]`, f.at, await stampOf(page, j + 1));
    await playOnAndLeave(page, f.at);
  }
});

/** A real schema 3 save turned into one past more busbot levels than any build ever sold, and resealed: no build wrote this. */
function doctored(rec: SaveRecord): SaveRecord {
  const env = JSON.parse(rec.header) as { sim: { levels: Record<string, number> } };
  env.sim.levels['crew.botSpeed'] = 9;
  return seal({ ...rec, header: JSON.stringify(env) });
}

for (const lang of ['en', 'tr'] as const) {
  const S = lang === 'tr' ? TR : EN;
  test.describe(lang === 'tr' ? 'in Turkish' : 'in English', () => {
    test.use({ locale: lang === 'tr' ? 'tr-TR' : 'en-US' });

    test(`an earlier save that cannot be brought forward is refused in plain words (${lang}), its backup offered, and nothing in storage changed`, async ({ page }, testInfo) => {
      await page.clock.install({ time: SAVED });
      const recs = storedRecords('schema3');
      const meta = recs.get(slotKey(3, 'meta')) as { main: 'a' | 'b' };
      const key = slotKey(3, meta.main);
      recs.set(key, doctored(recs.get(key) as SaveRecord));
      const json = JSON.stringify(Object.fromEntries(recs), (_k, v: unknown) => (v instanceof Uint8Array ? { $bytes: Buffer.from(v).toString('base64') } : v));
      await putRecords(page, json);
      const before = await dump(page);
      // the title reads the slot's card, which adds up; the save itself is read on the click
      expect((await cards(page)).map((x) => x.state)).toEqual(['ok', 'ok', 'ok']);
      await page.click('[data-key="3:play"]');
      await expect(dialog(page)).toBeVisible();
      await expect(dialog(page)).toContainText(S['why.older']);
      await expect(dialog(page)).toContainText(S['dlg.kept']);
      // nothing in it calls the save damaged: the game changed, not the disk (D407)
      await expect(dialog(page)).not.toContainText(/damaged|hasarlı|bozul/i);
      await expect(page.locator('.dialog-btn[data-answer="export"]')).toHaveText(S['card.export']);
      await expect(page.locator('.dialog-btn[data-answer="backup"]')).toBeVisible();
      // asking changed nothing that was stored
      expect(await dump(page)).toBe(before);
      await page.click('.dialog-btn[data-answer="backup"]');
      await page.waitForFunction(() => window.__hts!.mode() === 'play');
      expect(await page.evaluate(() => window.__hts!.begun())).toMatchObject({ fromBackup: true });
      expect(await page.evaluate(() => window.__hts!.stored())).toContain('3/damaged');

      // the same save as a file is refused at Import in plain words, and the empty slot stays empty
      await clockOut(page);
      await page.click('[data-key="1:clear"]');
      await page.click('.dialog-btn[data-answer="yes"]');
      await page.waitForFunction(() => window.__hts!.cards()[0].state === 'empty');
      const late = exportedFiles('schema3').find((x) => x.point === 'late')!;
      const path = testInfo.outputPath('schema3-late-doctored.json');
      writeFileSync(path, toFile(doctored(fromFile(late.text))));
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-key="1:import"]')]);
      await chooser.setFiles(path);
      await expect(dialog(page)).toContainText(S['dlg.importOlder']);
      await page.click('.dialog-btn[data-answer="close"]');
      expect((await cards(page))[0].state).toBe('empty');
    });
  });
}
