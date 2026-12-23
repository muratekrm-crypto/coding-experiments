// The tool card's small line (docs/SPEC.md, "Heads-up display": "current tool and its footprint"; job M7-19): each
// tool's stands on one line, in English and Turkish, at every value the game can give it: every level of the
// catalog's items for that tool, with and without the finds that better it. The Fan Remote's broke "every 8 / s".
// (That a number never leaves its unit, wherever a line does break, is held by tests/content/strings.test.ts.)
// And the card itself: with any tool in the hand its name stands on one line and the card is smaller than the
// sprinkle counter, the largest thing on the display (UI-004), also while the lane lock's sign is up.

import { CATALOG } from '../../src/content/catalog.ts';
import { FINDS } from '../../src/content/finds.ts';
import { PERKS } from '../../src/content/perks.ts';
import type { Derived, StatKey } from '../../src/content/stats.ts';
import { TOOLS, TOOL_BRUSH, TOOL_FAN, TOOL_RIDE, TOOL_SCRAPER, TOOL_TWEEZERS, TOOL_VAC } from '../../src/content/tools.ts';
import { setLocale, tIn, type Locale } from '../../src/i18n/index.ts';
import { deriveStats } from '../../src/sim/catalog.ts';
import { toolFoot } from '../../src/ui/tooldata.ts';
import { expect, test } from './fixtures.ts';
import { LATE, staged } from './layoutkit.ts';

// The world is painted only when a picture is taken (paint.ts): it reads the page's boxes.
test.use({ paint: 'looked at' });

const STATS: readonly (readonly [number, readonly StatKey[]])[] = [
  [TOOL_TWEEZERS, ['multiPluck', 'snapRadius']],
  [TOOL_BRUSH, ['brushRadius', 'brushRate']],
  [TOOL_SCRAPER, ['bladeWidth', 'pushSpeed']],
  [TOOL_VAC, ['vacRange', 'vacCone', 'vacSuction']],
  [TOOL_RIDE, ['deckWidth', 'rideSpeed']],
  [TOOL_FAN, ['gustLength', 'gustWidth', 'fanCooldown']],
];

/** Every different line the tool's card can say in the language set. */
function lines(tool: number, stats: readonly StatKey[]): string[] {
  const items = CATALOG.map((c, i) => [c, i] as const).filter(([c]) => c.stat !== undefined && stats.includes(c.stat));
  const finds = FINDS.map((f, i) => [f, i] as const).filter(([f]) => stats.includes(f.bonus.stat));
  const levels = new Uint8Array(CATALOG.length);
  const taken = new Uint8Array(FINDS.length);
  const perks = new Uint8Array(PERKS.length);
  const out = new Set<string>();
  const d = {} as Derived;
  const find = (k: number): void => {
    if (k === finds.length) {
      deriveStats(levels, d, perks, taken);
      out.add(toolFoot(tool, d));
      return;
    }
    for (const v of [0, 2]) {
      taken[finds[k][1]] = v;
      find(k + 1);
    }
  };
  const item = (k: number): void => {
    if (k === items.length) return find(0);
    const [c, i] = items[k];
    for (let l = 0; l <= (c.values?.length ?? 0); l++) {
      levels[i] = l;
      item(k + 1);
    }
  };
  item(0);
  return [...out];
}

for (const [w, h] of [
  [1280, 800],
  [1920, 1080],
] as const)
  test(`each tool's line stands on one line at its widest, in English and Turkish, at ${w} x ${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await staged(page, LATE);
    expect(STATS.map(([t]) => t).sort()).toEqual(TOOLS.map((_, i) => i));
    const broken: Record<string, string[]> = {};
    for (const lang of ['en', 'tr'] as Locale[]) {
      await page.evaluate((l) => {
        window.__hts!.locale(l);
        window.__hts!.advance(0.1, 10, { noDraw: true });
      }, lang);
      setLocale(lang);
      const said = STATS.map(([tool, stats]) => [TOOLS[tool].id, lines(tool, stats)] as [string, string[]]);
      setLocale('en');
      const key = '\u0001';
      said.push(['fork', [tIn(lang, 'hud.foot.fork', { key })]]);
      for (const [id, texts] of said) {
        expect(texts.length, id).toBeGreaterThan(0);
        const bad = await page.evaluate(
          ({ texts, key }) => {
            const foot = document.querySelector<HTMLElement>('.tool-foot')!;
            const range = document.createRange();
            // as the game draws it: a key named in the line is a key cap
            const cap = document.createElement('kbd');
            cap.className = 'keycap';
            cap.textContent = 'F';
            const one = document.createElement('span');
            one.textContent = 'x';
            foot.replaceChildren(one);
            const line = one.getBoundingClientRect().height;
            return texts
              .filter((s) => {
                const [a, b] = s.split(key);
                foot.replaceChildren(a);
                if (b !== undefined) foot.append(cap, b);
                range.selectNodeContents(foot);
                return range.getBoundingClientRect().height > line * 1.5 || foot.scrollWidth > foot.clientWidth + 1;
              })
              .map((s) => s.replace(key, 'F').replaceAll('\u00a0', ' '));
          },
          { texts, key },
        );
        if (bad.length) broken[`${lang} ${id}`] = [`${bad.length} of ${texts.length}`, ...bad.sort((a, b) => b.length - a.length).slice(0, 3)];
      }
    }
    expect(broken).toEqual({});
  });

/** The windows and text sizes the card is measured at: the text's own size on screen is what may break a name in two. */
const CARD_SIZES = [
  [1280, 800, 100],
  [1280, 720, 125],
  [1280, 720, 150],
  [1920, 1080, 100],
  [2560, 1440, 100],
] as const;

test('with any tool in the hand, and the lane lock on, the card has its name on one line and is smaller than the counter, in English and Turkish, at every text size (UI-004, CMF-030)', async ({ page }) => {
  await staged(page, LATE);
  // at work: the lane lock's key is heard only there
  await page.evaluate(() => window.__hts!.overlay('prompt'));
  await page.click('.overlay');
  await expect.poll(() => page.evaluate(() => window.__hts!.state().context)).toBe('play');
  await page.keyboard.press('KeyC');
  const found: string[] = [];
  let seen = 0;
  for (const [w, h, textScale] of CARD_SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate((ts) => window.__hts!.settings({ textScale: ts }), textScale);
    for (const lang of ['en', 'tr'] as Locale[]) {
      await page.evaluate((l) => window.__hts!.locale(l), lang);
      for (let tool = 0; tool < TOOLS.length; tool++) {
        await page.evaluate((tool) => {
          window.__hts!.command({ t: 'tool', tool });
          window.__hts!.advance(0.2, 10, { noDraw: true });
        }, tool);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const look = await page.evaluate(() => {
          const at = (s: string): HTMLElement => document.querySelector<HTMLElement>(s)!;
          const area = (s: string): number => at(s).getBoundingClientRect().width * at(s).getBoundingClientRect().height;
          const name = at('.tool-name');
          const words = document.createRange();
          words.selectNodeContents(name);
          const tall = words.getBoundingClientRect().height;
          words.setEnd(name.firstChild!, 1);
          return { name: name.textContent, lines: Math.round(tall / words.getBoundingClientRect().height), lane: at('.tool-lane').checkVisibility(), card: Math.round(area('.hud-tool')), counter: Math.round(area('.hud-counter')) };
        });
        const where = `${w} x ${h} at ${textScale}%, ${lang}, ${look.name}`;
        expect(look.lane, `${where}: the lane lock's sign`).toBe(true);
        seen++;
        if (look.lines !== 1 || look.card >= look.counter) found.push(`${where}: ${look.lines} lines, ${look.card} px\u00b2 against the counter's ${look.counter}`);
      }
    }
  }
  expect(seen).toBe(CARD_SIZES.length * 2 * TOOLS.length);
  expect(found).toEqual([]);
});
