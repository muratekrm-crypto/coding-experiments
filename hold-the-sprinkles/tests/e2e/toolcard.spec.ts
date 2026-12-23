// The tool card's small line (docs/SPEC.md, "Heads-up display": "current tool and its footprint"; job M7-19): each
// tool's stands on one line, in English and Turkish, at every value the game can give it: every level of the
// catalog's items for that tool, with and without the finds that better it. The Fan Remote's broke "every 8 / s".
// (That a number never leaves its unit, wherever a line does break, is held by tests/content/strings.test.ts.)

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
