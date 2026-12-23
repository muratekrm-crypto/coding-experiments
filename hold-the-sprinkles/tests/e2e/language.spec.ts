// The language row (docs/SPEC.md, "Writing and localisation": "The language is chosen from the browser on first
// run and can be changed on the title screen and in settings"; job M6-14). Changed with the heads-up display at
// its busiest, every piece of text drawn once and kept says itself again in the new language at once: the hint
// line, a plaque's card, a find's tag, a milestone's banner, the stat that flashed after a purchase, the
// tickets on the rail, the prompt, the break card and the settings screen it was changed on; and so does every
// screen open when the language changes. Nothing of the old language is left on screen: a visible text with a
// word that only the old language's string table uses (and the new one's never does) is a leftover. Then back
// again, the same the other way round.

import type { Page } from '@playwright/test';
import { FINDS } from '../../src/content/finds.ts';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';
import { TICKETS } from '../../src/content/tickets.ts';
import { tIn } from '../../src/i18n/index.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';
import { expect, test } from './fixtures.ts';
import { ALL_CERTS, own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page's words.
test.use({ paint: 'looked at' });

type Lang = 'en' | 'tr';

interface State {
  context: string;
  screen: string | null;
  overlay: string;
  ach: string[];
}

const state = (page: Page): Promise<State> => page.evaluate(() => window.__hts!.state() as unknown as State);
/** Display frames (the clock is frozen), drawn on the last. */
const tick = (page: Page, secs = 0.1): Promise<void> => page.evaluate((s) => window.__hts!.advance(s, 10), secs);

/** The words of a string table's texts: runs of three letters or more, placeholders left out, in lower case. */
function words(table: Record<string, string>): Set<string> {
  const out = new Set<string>();
  for (const v of Object.values(table)) for (const w of v.replace(/\{[^}]*\}/g, ' ').match(/\p{L}{3,}/gu) ?? []) out.add(w.toLowerCase());
  return out;
}
const EN_WORDS = words(EN);
const TR_WORDS = words(TR);
/** Words that only one language's table uses: seen on a page in the other language, they were left behind. */
const ONLY: Record<Lang, Set<string>> = {
  en: new Set([...EN_WORDS].filter((w) => !TR_WORDS.has(w))),
  tr: new Set([...TR_WORDS].filter((w) => !EN_WORDS.has(w))),
};

/**
 * Every visible text under `root` with a word only the `old` language uses. Key caps (the layout's own names
 * for keys), the language buttons (each named in its own language, on purpose) and proper names marked as not
 * to be translated (the libraries and typefaces in the credits) are left out.
 */
async function leftovers(page: Page, root: string, old: Lang): Promise<string[]> {
  const texts = await page.evaluate((sel) => {
    const out: string[] = [];
    const lang = document.documentElement.lang;
    for (const r of document.querySelectorAll<HTMLElement>(sel)) {
      const walk = document.createTreeWalker(r, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const text = (n.textContent ?? '').trim();
        const el = n.parentElement;
        if (!text || !el) continue;
        if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
        if (el.closest('.hidden, .sr-only, kbd, .keycap, [translate="no"]')) continue;
        const own = el.closest<HTMLElement>('[lang]');
        if (own && own !== document.documentElement && own.lang !== lang) continue;
        out.push(text);
      }
    }
    return out;
  }, root);
  return texts.filter((x) => (x.match(/\p{L}{3,}/gu) ?? []).some((w) => ONLY[old].has(w.toLowerCase())));
}

/** How much text is visible under `root` (so that a scan of nothing cannot pass). */
const visibleTexts = (page: Page, root: string): Promise<number> =>
  page.evaluate((sel) => {
    let n = 0;
    for (const r of document.querySelectorAll<HTMLElement>(sel)) {
      const walk = document.createTreeWalker(r, NodeFilter.SHOW_TEXT);
      for (let t = walk.nextNode(); t; t = walk.nextNode()) if ((t.textContent ?? '').trim() && t.parentElement?.checkVisibility({ visibilityProperty: true, opacityProperty: true })) n++;
    }
    return n;
  }, root);

async function openSettingsFromBreak(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await state(page)).overlay).toBe('resume');
  await page.click('.overlay-action[data-pause="settings"]');
  await expect.poll(async () => (await state(page)).screen).toBe('settings');
}

/** The language row's button for `lang`, clicked; the screen it is on says itself in that language at once. */
async function chooseLanguage(page: Page, lang: Lang, old: Lang): Promise<void> {
  await page.click(`#set-language [data-value="${lang}"]`);
  await expect(page.locator(`#set-language [data-value="${lang}"]`)).toHaveAttribute('aria-checked', 'true');
  expect(await page.evaluate(() => document.documentElement.lang)).toBe(lang);
  await expect(page.locator('.settings .menu-title')).toHaveText(tIn(lang, 'set.title'));
  expect(await leftovers(page, '.screen.settings', old), `the settings screen: ${old} left`).toEqual([]);
}

/** Escape back to the break card (nothing of the old language on it), and its button back to work: one frame. */
async function backToWork(page: Page, old: Lang): Promise<void> {
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await state(page)).screen).toBeNull();
  await expect.poll(async () => (await state(page)).overlay).toBe('resume');
  expect(await leftovers(page, '.overlay', old), `the break card: ${old} left`).toEqual([]);
  await page.click('.overlay .btn');
  await expect.poll(async () => (await state(page)).overlay).toBe('none');
  await tick(page, 1 / 10);
}

const A = FINDS.findIndex((f) => f.id === 'fortuneSlip');
const B = FINDS.findIndex((f) => f.id === 'paperUmbrella');

test('the language row: a card, a tag, a banner, a hint and the rail already on screen follow a change of language at once, there and back', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  // every zone certified and the three crews hired (each one a plaque), the clock frozen
  await page.evaluate((code) => {
    const h = window.__hts!;
    h.freeze(true);
    new Function('h', code)(h);
  }, own([ALL_CERTS, ['crew.ants', 1], ['crew.bots', 1], ['crew.posts', 1]]));
  await page.click('.overlay');
  await expect.poll(async () => (await state(page)).context).toBe('play');
  await tick(page, 0.3);
  // a purchase at the Pass: its stat flashes under the tool card
  await page.evaluate(() => {
    const h = window.__hts!;
    h.grant(10_000_000_000);
    if (!h.command({ t: 'buy', item: 'tweezers.speed' })) throw new Error('purchase refused');
    h.advance(0.1, 10);
  });
  // two order tickets on the rail
  await page.evaluate((ids) => {
    const h = window.__hts!;
    for (const id of ids) {
      const n = (h.state().rail as string[]).length;
      if (n >= 2) break;
      try {
        h.dealTicket(id, n);
      } catch {
        // not one the rail can take now: the next
      }
    }
    h.advance(0.1, 10);
  }, TICKETS.map((d) => d.id));
  // the first find picked up with Interact: its tag, a plaque's card for it, and its hints queued
  await page.evaluate(
    ([k, b, rm, rt]) => {
      const h = window.__hts!;
      h.uncoverFind(k);
      h.uncoverFind(b);
      const [u, v] = h.findsView(k).lies!;
      h.teleport(u + 1 / (rm + rt * Math.sin(v)), v);
      h.lookAt(u, v);
      h.advance(0.2, 10);
    },
    [A, B, R_MAJOR, R_TUBE] as const,
  );
  await page.keyboard.press('KeyE');
  await tick(page, 0.1);
  // a milestone's banner, and the lane lock's hint on the line
  await page.evaluate(() => {
    const h = window.__hts!;
    h.hudShow({ milestone: 3 });
    h.advance(0.1, 10);
  });
  await page.keyboard.press('KeyC');
  await tick(page, 0.1);
  // over to the second find, so that the prompt offers to pick it up
  await page.evaluate(
    ([b, rm, rt]) => {
      const h = window.__hts!;
      const [u, v] = h.findsView(b).lies!;
      h.teleport(u + 1 / (rm + rt * Math.sin(v)), v);
      h.lookAt(u, v);
      h.advance(0.1, 10);
    },
    [B, R_MAJOR, R_TUBE] as const,
  );
  const pieces = {
    hint: page.locator('.hint.show'),
    find: page.locator('.find-card.show .find-title'),
    plaque: page.locator('.plaque-card.show .plaque-title'),
    banner: page.locator('.hud-banner .banner-title'),
    stat: page.locator('.stat-flash.show'),
    prompt: page.locator('.hud-prompt.show'),
    rail: page.locator('.hud-rail .check').first(),
  };
  for (const [name, loc] of Object.entries(pieces)) await expect(loc, `${name} is up`).toBeVisible();
  await expect(pieces.hint).toHaveText(tIn('en', 'hud.laneLock.on'));
  await expect(pieces.find).toHaveText(tIn('en', `find.${FINDS[A].id}.name` as never));
  const plaqueEn = (await pieces.plaque.textContent()) ?? '';
  const bannerEn = (await pieces.banner.textContent()) ?? '';
  expect(await leftovers(page, 'body', 'tr')).toEqual([]);
  const texts = await visibleTexts(page, '.hud');
  expect(texts).toBeGreaterThan(20);

  // to Turkish, on the settings row from the break card; back at work the same moment's pieces are Turkish
  await openSettingsFromBreak(page);
  await chooseLanguage(page, 'tr', 'en');
  // the hint line under the break card already says its hint in Turkish (back at work, the drag-to-look hint
  // that going back to work brings covers it: the lane lock's answer is a passing one and does not come back)
  expect(await page.locator('.hint').textContent()).toBe(tIn('tr', 'hud.laneLock.on'));
  await backToWork(page, 'en');
  for (const [name, loc] of Object.entries(pieces)) await expect(loc, `${name} is still up`).toBeVisible();
  await expect(pieces.find).toHaveText(tIn('tr', `find.${FINDS[A].id}.name` as never));
  expect(await pieces.banner.textContent()).not.toBe(bannerEn);
  expect(await pieces.plaque.textContent()).not.toBe(plaqueEn);
  const left = await leftovers(page, 'body', 'en');
  expect(left, 'English left on the Turkish page').toEqual([]);
  expect(await visibleTexts(page, '.hud')).toBeGreaterThan(texts / 2);

  // and back to English: nothing Turkish left
  await openSettingsFromBreak(page);
  const hintTr = await page.locator('.hint').textContent();
  await chooseLanguage(page, 'en', 'tr');
  expect(await page.locator('.hint').textContent()).not.toBe(hintTr);
  await backToWork(page, 'tr');
  for (const [name, loc] of Object.entries(pieces)) await expect(loc, `${name} is still up`).toBeVisible();
  await expect(pieces.find).toHaveText(tIn('en', `find.${FINDS[A].id}.name` as never));
  expect(await pieces.plaque.textContent()).toBe(plaqueEn);
  expect(await pieces.banner.textContent()).toBe(bannerEn);
  expect(await leftovers(page, 'body', 'tr'), 'Turkish left on the English page').toEqual([]);
});

test('the language changed under an open screen: every screen says itself again in the new language, nothing of the old left', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => {
    const h = window.__hts!;
    h.freeze(true);
    h.fixture('2h', undefined, { ticket: true });
    h.overlay('none');
    h.advance(0.3, 10);
  });
  const screens = ['catalog', 'map', 'tickets', 'perks', 'lostfound', 'plaques', 'clock', 'handbook', 'settings', 'credits', 'ending'] as const;
  const rootOf: Record<string, string> = { clock: 'timeclock' };
  for (const name of screens) {
    let from: Lang = 'en';
    for (const to of ['tr', 'en'] as const) {
      await page.evaluate((n) => {
        const h = window.__hts!;
        h.screen(n);
        h.advance(0.5, 5);
      }, name);
      expect(await page.evaluate(() => window.__hts!.openScreen())).toBe(name);
      const root = `.screen.${rootOf[name] ?? name}`;
      expect(await visibleTexts(page, root), `${name}: text on it`).toBeGreaterThan(3);
      expect(await leftovers(page, root, to), `${name} in ${from}, before the change`).toEqual([]);
      await page.evaluate((l) => {
        window.__hts!.settings({ language: l });
        window.__hts!.advance(0.2, 5);
      }, to);
      expect(await page.evaluate(() => document.documentElement.lang)).toBe(to);
      expect(await leftovers(page, root, from), `${name}: ${from} left after the change to ${to}`).toEqual([]);
      await page.evaluate(() => {
        window.__hts!.screen(null);
        window.__hts!.advance(0.1, 10);
      });
      from = to;
    }
  }
});
