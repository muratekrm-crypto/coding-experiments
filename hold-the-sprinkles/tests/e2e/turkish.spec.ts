// Turkish on screen (job M6-12; docs/SPEC.md, "Writing and localisation": "If a string does not fit, shorten the
// string rather than shrinking the font"; LOC-009, LOC-011). The catalog's pages, the house rules, a find's card,
// the Lost & Found, the commendations and the order tickets are opened at 1280 x 800, first in English, then the
// language is changed to Turkish on the open screen: every text there is whole (the layout check: nothing runs
// past its box, nothing is cut off by the screen's edge, nothing under 12 px), and each kind of text is the size
// it is in English, so no Turkish string got a smaller font. Then the canvas: the sign lettering's sizes are
// checked in Node (tests/content/signfit.test.ts) with the font files measured by fontkit, and here the browser's
// own canvas measures the same strings the same.
//
// HTS_TURKISH_SHOTS=1 also writes the pictures of docs/screenshots/m6/turkish/ to artifacts/turkish/.

import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { FINDS } from '../../src/content/finds.ts';
import { FONT_STACK } from '../../src/content/type.ts';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';
import { measureText } from '../content/fontmeasure.ts';
import { expect, layoutProblems, test } from './fixtures.ts';
import { ALL_CERTS, BUY, own } from './stage.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page's words and boxes.
test.use({ paint: 'looked at' });

const OUT = 'artifacts/turkish';
const SHOTS = !!process.env.HTS_TURKISH_SHOTS;

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: `${OUT}/${name}-1280x800-tr.jpg`, type: 'jpeg', quality: 88 });
}

/** A fresh shift, the clock frozen, in `lang`, then `stage` run in the page (h is the hooks). */
async function staged(page: Page, stage: string, lang: 'en' | 'tr' = 'en'): Promise<void> {
  await page.goto('./?test=1&fresh&preset=high');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.evaluate(
    ({ s, l }) => {
      const h = window.__hts!;
      h.freeze(true);
      h.locale(l);
      h.draw();
      new Function('h', s)(h);
    },
    { s: stage, l: lang },
  );
}

/** Let the page settle: a frame drawn, transitions shown where they were going. */
async function settle(page: Page): Promise<void> {
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    window.__hts!.draw();
    for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
  });
}

/** The text under `root` on screen: each kind (by class) with the font sizes it is shown at, px, and every element's own text. */
async function look(page: Page, root: string): Promise<{ sizes: Record<string, number[]>; texts: string[] }> {
  return page.evaluate((sel) => {
    const sizes: Record<string, number[]> = {};
    const texts: string[] = [];
    for (const r of document.querySelectorAll<HTMLElement>(sel)) {
      for (const el of [r, ...r.querySelectorAll<HTMLElement>('*')]) {
        if (!el.checkVisibility({ visibilityProperty: true }) || el.closest('.hidden, .sr-only')) continue;
        const own = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? '').join('').trim();
        if (!own) continue;
        texts.push(own);
        const cls = typeof el.className === 'string' && el.className.trim() ? el.className.trim().split(/\s+/)[0] : el.tagName.toLowerCase();
        const px = parseFloat(getComputedStyle(el).fontSize);
        sizes[cls] = [...new Set([...(sizes[cls] ?? []), px])].sort((a, b) => a - b);
      }
    }
    return { sizes, texts };
  }, root);
}

/** English strings that read differently in Turkish: one of them on a Turkish screen was left in English. */
const ENGLISH_ONLY = new Set<string>(Object.entries(EN).flatMap(([k, v]) => (TR[k as keyof typeof TR] !== v && /[a-z]{3}/i.test(v) ? [v] : [])));

/**
 * The open screen (or card) in English, then in Turkish: the language changed on the open screen or card (a card
 * already up says itself again in the new language since M6-14). Every Turkish text whole and in Turkish, each
 * kind at its English size.
 */
async function sameInTurkish(page: Page, root: string, name: string): Promise<number> {
  await settle(page);
  const en = await look(page, root);
  await page.evaluate(() => {
    window.__hts!.locale('tr');
    window.__hts!.draw();
  });
  await settle(page);
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('tr');
  const tr = await look(page, root);
  await shot(page, name);
  expect(await layoutProblems(page), name).toEqual([]);
  expect(tr.texts.filter((x) => ENGLISH_ONLY.has(x)), `${name}: English left on the Turkish screen`).toEqual([]);
  const kinds = Object.keys(en.sizes).filter((k) => k in tr.sizes);
  expect(kinds.length, `${name}: kinds of text seen in both languages`).toBeGreaterThan(2);
  for (const k of kinds) expect(tr.sizes[k], `${name}: ${k} in Turkish`).toEqual(en.sizes[k]);
  return kinds.length;
}

/** Two hours into the reference shift, played on until the next ticket prints, at the Pass with the Glazier put away. */
const AT_PASS_2H = `h.fixture('2h', undefined, { ticket: true });
  if (!h.command({ t: 'tool', tool: 0 })) throw new Error('could not put the Glazier away');
  h.teleport(0, ${0.6 / R_TUBE});
  h.overlay('none');`;

test.describe('Turkish at 1280 x 800: every line whole, at the size the English has (LOC-009, LOC-011)', () => {
  test('the Supply Locker, every page, early in a shift and two hours in', async ({ page }) => {
    test.setTimeout(300_000);
    for (const [when, stage] of [
      ['early', `${BUY} h.grant(3_000_000); buy('tweezers.speed', 2); buy('carry.apron', 3); buy('carry.funnel'); buy('brush.unlock'); buy('brush.radius'); h.overlay('none');`],
      ['2h', `h.fixture('2h'); h.overlay('none');`],
    ] as const) {
      await staged(page, `${stage} h.screen('catalog'); h.advance(1.2, 4);`);
      const tabs = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.screen.catalog .menu-tab')].filter((b) => !b.classList.contains('hidden')).length);
      expect(tabs).toBeGreaterThan(1);
      for (let i = 0; i < tabs; i++) {
        await page.evaluate((n) => {
          window.__hts!.locale('en');
          [...document.querySelectorAll<HTMLElement>('.screen.catalog .menu-tab')].filter((b) => !b.classList.contains('hidden'))[n].click();
          window.__hts!.advance(0.3, 3);
        }, i);
        await sameInTurkish(page, '.screen.catalog', `catalog-${when}-${i + 1}`);
      }
    }
  });

  test('the house rules, the Lost & Found, the commendations and the order tickets, two hours in', async ({ page }) => {
    test.setTimeout(300_000);
    for (const screen of ['perks', 'lostfound', 'plaques', 'tickets']) {
      await staged(page, `${AT_PASS_2H} h.screen('${screen}'); h.advance(0.5, 3);`);
      await sameInTurkish(page, `.screen.${screen}`, screen);
    }
  });

  test("a find's card as it comes in", async ({ page }) => {
    test.setTimeout(240_000);
    const find = FINDS.findIndex((f) => f.id === 'fortuneSlip');
    const stage = `${own([ALL_CERTS])}
      h.overlay('none');
      h.uncoverFind(${find});
      const [fu, fv] = h.findsView(${find}).lies;
      h.teleport(fu + 1.2 / (${R_MAJOR} + ${R_TUBE} * Math.sin(fv)), fv);
      h.lookAt(fu, fv);
      h.advance(0.3, 10);
      if (!h.command({ t: 'takeFind', find: ${find} })) throw new Error('could not pick it up');
      h.advance(0.45, 20);
      if (!document.querySelector('.find-card.show')) throw new Error('no card');`;
    await staged(page, stage);
    await sameInTurkish(page, '.find-card', 'find-card');
  });
});

test('the browser measures the sign lettering as the fit test does (tests/content/signfit.test.ts)', async ({ page }) => {
  await page.goto('./?test=1&fresh&preset=test');
  await page.waitForFunction(() => window.__hts?.ready === true);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const D = FONT_STACK.display;
  const M = FONT_STACK.mono;
  const samples: [string, string][] = [];
  for (const table of [EN, TR] as Record<string, string>[]) {
    for (const k of ['sign.chute', 'sign.locker', 'sign.lostfound', 'sign.clock', 'sign.plaques', 'sign.jukebox', 'sign.perks', 'party.bannerText', 'ticket.order.stamp']) samples.push([`800 30px ${D}`, table[k]]);
    for (const line of table['sign.edge'].split('\n')) samples.push([`800 30px ${D}`, line]);
    for (const line of table['sign.last'].split('\n')) samples.push([`700 32px ${D}`, line]);
    for (const k of ['ticket.order.table', 'ticket.order.item', 'ticket.order.note', 'ticket.noTip']) samples.push([`500 15px ${M}`, table[k]]);
    samples.push([`italic 500 22px ${M}`, table['ticket.last.line']]);
  }
  const inBrowser = await page.evaluate((s) => {
    const g = document.createElement('canvas').getContext('2d')!;
    return s.map(([font, text]) => {
      g.font = font;
      return g.measureText(text).width;
    });
  }, samples);
  for (let i = 0; i < samples.length; i++) {
    const [font, text] = samples[i];
    // within half a percent and half a pixel: the fit test's margins are wider than that
    expect(Math.abs(inBrowser[i] - measureText(font, text)), `${font.split(' "')[0]} ${text}: browser ${inBrowser[i]}, fontkit ${measureText(font, text)}`).toBeLessThanOrEqual(0.5 + inBrowser[i] * 0.005);
  }
});

test.describe('pictures in Turkish (HTS_TURKISH_SHOTS=1)', () => {
  test.skip(!SHOTS, 'pictures only on request');
  test.use({ locale: 'tr-TR' });

  test('the title, the settings on both tabs, the Time Clock and the handbook', async ({ page }) => {
    test.setTimeout(240_000);
    await page.goto('./?test=1&preset=high');
    await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title');
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.waitForTimeout(300);
    await shot(page, 'title');
    expect(await layoutProblems(page)).toEqual([]);
    await page.click('.title-btn.settings');
    await page.waitForFunction(() => window.__hts!.openScreen() === 'settings');
    await page.waitForTimeout(200);
    await shot(page, 'settings-options');
    expect(await layoutProblems(page)).toEqual([]);
    await page.locator('.screen.settings .menu-tab').nth(1).click();
    await page.waitForTimeout(200);
    await shot(page, 'settings-controls');
    expect(await layoutProblems(page)).toEqual([]);

    await staged(page, `h.locale('tr'); h.fixture('2h'); h.overlay('none'); h.screen('clock'); h.advance(1.2, 4);`);
    await settle(page);
    await shot(page, 'timeclock');
    expect(await layoutProblems(page)).toEqual([]);
    await staged(page, `h.locale('tr'); h.overlay('none'); h.screen('handbook'); h.advance(0.3, 3);`);
    await settle(page);
    await shot(page, 'handbook');
    expect(await layoutProblems(page)).toEqual([]);
  });

  test("the cold open's order, stamped", async ({ page }) => {
    test.setTimeout(240_000);
    await page.goto('./?test=1&coldopen&preset=high');
    await page.waitForFunction(() => window.__hts?.ready === true && window.__hts.mode() === 'title' && window.__hts.cards().length === 3);
    await page.evaluate(() => window.__hts!.freeze(true));
    await page.click('.title-btn.new');
    await page.waitForFunction(() => window.__hts!.mode() === 'play');
    await page.evaluate(() => window.__hts!.advance(3.4, 60, { drawEvery: 1000 }));
    await shot(page, 'coldopen-stamp');
  });
});
