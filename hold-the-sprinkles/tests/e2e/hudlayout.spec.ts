// The heads-up display's layout (job M6-9; docs/SPEC.md, "Heads-up display": "It is laid out for 1280 x 800
// first, and it scales as described under 'Eyes'"; UI-004, UI-016, CMF-030, CMF-032, CMF-033). Four hours into
// the reference shift, with every piece that can be up at once put up with the longest words it can show (the
// shift clock and the performance lines on, a debt, a plaque's and a find's card, the fork's gauge, the hint
// line, the prompt, a purchase's stat, the name under the reticle), at the text
// sizes 80 and 150% in a 1280 x 800 and a 1280 x 720 window, in Turkish at 150%, and in a window smaller than the
// design (1024 x 600): no two pieces meet, none leaves the window, nothing but the reticle
// and its name covers the middle of the view, the counter is the largest thing on the display, and the layout
// check (fixtures.ts) finds nothing. On an ultrawide window the 3D view fills the window and the display keeps
// to a centred 16:9 area (D346). The same at 100% at the six window sizes of the screenshot matrix is
// matrix.spec.ts's, which holds it to these checks in three languages (its cells 'hud' and 'hud-banner'; job M7-10).
//
// HTS_LAYOUT_SHOTS=1 also writes the pictures of docs/screenshots/m6/layout/ to artifacts/layout/.

import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { SPAWN } from '../../src/content/pass.ts';
import { t, tIn, type Locale } from '../../src/i18n/index.ts';
import { R_MAJOR, R_TUBE } from '../../src/sim/geom.ts';
import { expect, layoutProblems, test, windowAt } from './fixtures.ts';
import { ALWAYS_UP, FULLEST, LATE, fitHud, fullHud, hudLook, hudWords, settle, smallText, staged } from './layoutkit.ts';

// The world is painted only when a picture is taken (paint.ts): what is measured is the display's boxes and words.
test.use({ paint: 'looked at' });

const OUT = 'artifacts/layout';
const SHOTS = !!process.env.HTS_LAYOUT_SHOTS;

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS) return;
  mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 85 });
}

/** The display staged at its fullest (with and without a milestone's banner): nothing found. `least`: the pieces to be seen. */
async function fullest(page: Page, name: string, lang: Locale = 'en', textScale = 100, least = FULLEST): Promise<void> {
  await staged(page, LATE, { lang, textScale, preset: 'high' });
  const words = hudWords(lang);
  for (const banner of [false, true]) {
    await fullHud(page, words, banner);
    await shot(page, banner ? `${name}-banner` : name);
    const look = await hudLook(page);
    expect(look.problems, `${name}${banner ? ' with a banner' : ''}`).toEqual([]);
    // the counter, the compass (or the banner), the rail, the wages, the stars, a card (or two), the tool card, the
    // stat, the pouch, the prompt, the fork, the clock, the reticle and its name, and where there is room the hint
    // (it waits under a banner in a short display), the debt, the rate panel and the performance lines
    expect(Object.keys(look.boxes).length, 'pieces seen').toBeGreaterThanOrEqual(least);
    // a count lets a piece go missing behind another, so those that give way to nothing are asked for by name; but in a
    // short window a banner prints in the tickets' place, and in two columns the stat stands for the tool card and the
    // fork's gauge (the narrow windows' own test below)
    const missing = ALWAYS_UP.filter((p) => !(p in look.boxes) && !(p === 'rail' && 'banner' in look.boxes));
    if (least === FULLEST) expect(missing, `${name}${banner ? ' with a banner' : ''}: not up`).toEqual([]);
    expect(await layoutProblems(page), `${name}${banner ? ' with a banner' : ''}`).toEqual([]);
    // body text 16 px and nothing under 12 px, times the text size (CMF-031, CMF-030)
    expect((await smallText(page, '.hud', textScale)).problems, `${name}${banner ? ' with a banner' : ''}`).toEqual([]);
  }
}

test.describe('the heads-up display at each text size (CMF-030, CMF-032)', () => {
  for (const [w, h] of [
    [1280, 800],
    [1280, 720],
  ] as const) {
    for (const ts of [80, 150]) {
      test(`at ${ts}% in ${w} x ${h}`, async ({ page }) => {
        await page.setViewportSize({ width: w, height: h });
        await fullest(page, `hud-${w}x${h}-${ts}`, 'en', ts);
      });
    }
  }
  test('at 150% in 1280 x 720, in Turkish', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await fullest(page, 'hud-1280x720-150-tr', 'tr', 150);
  });
  test('in a window smaller than the design, 1024 x 600: nothing shrinks', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 600 });
    await fullest(page, 'hud-1024x600');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('16px');
  });
  test('in a window hardly wide enough for its three columns, 856 x 600', async ({ page }) => {
    await page.setViewportSize({ width: 856, height: 600 });
    await fullest(page, 'hud-856x600');
  });
});

test('at every text size from 80 to 150% in steps of five, in both languages, what is up for long keeps apart, with the longest hint and without: the rate panel stays in its column (D548)', async ({ page }) => {
  test.setTimeout(480_000);
  await staged(page, LATE, { preset: 'test' });
  // no debt over the panel and no performance lines under it, so that it stands where it stands in most of a shift
  await page.evaluate(() => {
    window.__hts!.settings({ perfOverlay: false, shiftClock: false });
    window.__hts!.advance(0.2, 10);
  });
  const found: string[] = [];
  let panels = 0;
  let hints = 0;
  for (const lang of ['en', 'tr'] as const) {
    const words = hudWords(lang);
    await page.evaluate((l) => window.__hts!.locale(l), lang);
    for (const [w, h] of [
      [1280, 800],
      [1024, 768],
    ] as const) {
      await windowAt(page, w, h);
      for (let ts = 80; ts <= 150; ts += 5) {
        await page.evaluate((n) => window.__hts!.settings({ textScale: n }), ts);
        for (const hint of [false, true]) {
          await page.evaluate(
            ([key, on]) => {
              const h = window.__hts!;
              // the hint of the size before has run out; one put up now stays for the look
              if (on) h.hudShow({ hint: key, secs: 1 });
              h.advance(on ? 0.15 : 1.5, 20);
            },
            [words.hint, hint] as const,
          );
          await fitHud(page);
          await page.evaluate(() => {
            for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
          });
          const look = await hudLook(page);
          if (look.boxes.panel) panels++;
          if (hint && look.boxes.hint) hints++;
          for (const problem of look.problems) found.push(`${lang}, ${w} x ${h}, ${ts}%${hint ? ', a hint up' : ''}: ${problem}`);
        }
      }
    }
  }
  expect(found).toEqual([]);
  expect(panels, 'looks with the rate panel up').toBeGreaterThan(80);
  expect(hints, 'looks with the longest hint up').toBe(60);
});

test.describe('in a window too narrow for three columns (852 px and less at 100%): two, the tickets under the counter, and the prompt over the bottom tags across it (D545)', () => {
  for (const [w, h, lang, ts] of [
    [852, 600, 'en', 100],
    [800, 600, 'tr', 100],
    [704, 560, 'tr', 100],
    [1024, 768, 'en', 150],
  ] as const) {
    test(`${w} x ${h} at ${ts}%, in ${lang}: at its fullest nothing lies on anything`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      // the hint line waits for a card at the right, the stars for one that needs their room, and the stat that flashes stands for the
      // tool card and the fork's gauge
      const name = `hud-narrow-${w}x${h}-${ts}-${lang}`;
      await fullest(page, name, lang, ts, 11);
      // the flash gone: the gauge, in the tool card's place
      await page.evaluate(() => {
        const e = document.querySelector('.stat-flash')!;
        e.classList.remove('show');
        e.removeAttribute('style');
      });
      await fitHud(page);
      await shot(page, `${name}-fork`);
      const look = await hudLook(page);
      expect(look.problems, `${name}, the fork's gauge`).toEqual([]);
      expect(Object.keys(look.boxes), 'the gauge for the tool card').toContain('fork');
      expect(Object.keys(look.boxes), 'the gauge for the tool card').not.toContain('tool');
      // two columns: the counter and the tickets at the left, the wages at the right
      expect(look.boxes.counter[0]).toBeCloseTo(look.boxes.compass[0], 0);
      expect(look.boxes.counter[2]).toBeLessThan(look.boxes.wages[0]);
    });
  }

  test('640 x 480: the first minute, and four hours in, nothing lies on anything', async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 640, height: 480 });
    for (const [name, stage] of [
      ['first', `h.overlay('none'); h.advance(1.5, 10);`],
      ['4h', `h.fixture('4h'); h.overlay('none'); h.advance(1.5, 4);`],
    ] as const) {
      await staged(page, stage, { preset: 'high' });
      await page.evaluate(() => {
        const h = window.__hts!;
        h.hudShow({ hint: 'Look around with the mouse. Hold the left button to pluck the sprinkle under the reticle.', secs: 60 });
        h.advance(0.3, 20);
      });
      await settle(page);
      await shot(page, `hud-narrow-640x480-${name}`);
      const look = await hudLook(page);
      for (const piece of ['counter', 'rail', 'wages', 'pouch', 'tool', 'hint']) expect(Object.keys(look.boxes), name).toContain(piece);
      // (this small, a line may cross the edge of the middle that is kept free elsewhere; the reticle stays clear)
      expect(look.problems.filter((x) => !x.endsWith('over the middle of the view')), name).toEqual([]);
      expect(await layoutProblems(page), name).toEqual([]);
      expect((await smallText(page, '.hud', 100)).problems, name).toEqual([]);
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), name).toBe('16px');
    }
  });
});

test('the compass strip is there while it has something to point at, and nothing else moves when it comes or goes', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/?test=1&fresh');
  await page.waitForFunction(() => window.__hts?.ready === true);
  // the strip's opacity, the names on it, and where the counter and the hint line stand
  const at = (off: number, yaw: number): Promise<{ strip: number; marks: string[]; others: number[] }> =>
    page.evaluate(
      ([off, yaw, u, v]) => {
        const h = window.__hts!;
        h.overlay('none');
        h.teleport(u + off, v);
        h.look(yaw, -0.2);
        h.advance(0.4, 10);
        const strip = document.querySelector('.hud-compass')!;
        for (const a of strip.getAnimations()) a.finish();
        const top = (s: string): number => document.querySelector(s)!.getBoundingClientRect().top;
        return {
          strip: Number(getComputedStyle(strip).opacity),
          marks: [...strip.querySelectorAll('.compass-mark:not(.hidden)')].map((m) => m.textContent ?? ''),
          others: [top('.hud-counter'), top('.hint')],
        };
      },
      [off, yaw, SPAWN.x / R_MAJOR, SPAWN.y / R_TUBE] as const,
    );
  const start = await at(0, 0);
  const back = await at(12 / R_MAJOR, Math.PI);
  const away = await at(12 / R_MAJOR, 0);
  expect([start.strip, start.marks], 'at the Pass, a new shift').toEqual([0, []]);
  expect([back.strip, back.marks], 'twelve metres off, looking back at it').toEqual([1, [t('hud.compass.pass', { d: t('unit.m', { v: '12' }) })]]);
  expect([away.strip, away.marks], 'and with the back to it').toEqual([0, []]);
  expect(back.others).toEqual(start.others);
  expect(away.others).toEqual(start.others);
});

test('the money that pops, with each of its notes, covers no word of the wages it stands on and reaches no other piece (M7-19)', async ({ page }) => {
  for (const [w, h, textScale] of [
    [1280, 800, 100],
    [1024, 600, 100],
    [1280, 720, 150],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    for (const lang of ['en', 'tr'] as const) {
      await staged(page, `h.overlay('none');`, { lang, textScale });
      await page.evaluate(() => {
        // stars to spend beside the wages, and the money popped as the mug's drip pays it
        document.querySelector('.hud-stars')!.classList.remove('hidden');
        window.__hts!.hudShow({ drip: 999_900_000 });
      });
      for (const wages of ['$0.16', '$999.9K'])
        for (const amount of ['+$0.01', '+$999.9K'])
          for (const key of ['hud.popTip', 'hud.popDrip', 'hud.popCredit'] as const) {
            await page.evaluate(
              ({ wages, amount, note }) => {
                document.querySelector('.money-value')!.textContent = wages;
                document.querySelector('.money-pop')!.firstChild!.textContent = amount;
                document.querySelector('.pop-note')!.textContent = note;
                for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish();
              },
              { wages, amount, note: tIn(lang, key) },
            );
            const look = await hudLook(page);
            expect(look.boxes.pop, 'the pop is up').toBeDefined();
            expect(look.boxes.stars, 'the stars are up').toBeDefined();
            expect(look.problems, `${w} x ${h} at ${textScale}%, ${lang}: ${amount} "${tIn(lang, key)}" on ${wages}`).toEqual([]);
          }
    }
  }
});

test('the text size and the window scale the interface together: the smaller of width / 1280 and height / 800, never under the design size (CMF-030, CMF-032)', async ({ page }) => {
  await staged(page, `h.overlay('none');`);
  const sizes: [number, number, number, number][] = [
    [1280, 800, 100, 16],
    [1280, 720, 100, 16],
    [1024, 600, 100, 16],
    [1920, 1080, 100, 16 * 1.35],
    [2560, 1440, 100, 16 * 1.8],
    [3440, 1440, 100, 16 * 1.8],
    [1280, 800, 80, 12.8],
    [1280, 800, 150, 24],
    [1920, 1200, 150, 16 * 1.5 * 1.5],
  ];
  for (const [w, h, ts, px] of sizes) {
    await windowAt(page, w, h);
    await page.evaluate((ts) => window.__hts!.settings({ textScale: ts }), ts);
    await page.waitForFunction((px) => Math.abs(parseFloat(getComputedStyle(document.documentElement).fontSize) - px) < 0.01, px);
  }
});

test('an ultrawide window: the 3D view fills it, the heads-up display keeps to a centred 16:9 area (CMF-033)', async ({ page }) => {
  await page.setViewportSize({ width: 3440, height: 1440 });
  await staged(page, `h.overlay('none'); h.draw();`, { preset: 'high' });
  const view = await page.evaluate(() => {
    const c = document.getElementById('view') as HTMLCanvasElement;
    const r = c.getBoundingClientRect();
    return { box: [r.left, r.top, r.width, r.height], aspect: c.width / c.height };
  });
  expect(view.box).toEqual([0, 0, 3440, 1440]);
  // the drawing buffer has the window's shape (the render scale may make it smaller, never another shape)
  expect(Math.abs(view.aspect - 3440 / 1440)).toBeLessThan(0.01);
  // the corners: the rail and the tool card at the left of the 16:9 area, the wages and the pouch at its right
  const area = (1440 * 16) / 9;
  const x0 = (3440 - area) / 2;
  const edge = 1.8 * 16;
  const at = await page.evaluate(() => {
    const r = (s: string): DOMRect => document.querySelector(s)!.getBoundingClientRect();
    return { rail: r('.hud-rail').left, tool: r('.hud-tool').left, wages: r('.hud-money').right, pouch: r('.hud-pouch').right, counter: (r('.hud-counter').left + r('.hud-counter').right) / 2 };
  });
  for (const left of [at.rail, at.tool]) expect(left).toBeCloseTo(x0 + edge, 0);
  for (const right of [at.wages, at.pouch]) expect(right).toBeCloseTo(x0 + area - edge, 0);
  expect(at.counter).toBeCloseTo(3440 / 2, 0);
  await shot(page, 'ultrawide-3440x1440');
  expect(await layoutProblems(page)).toEqual([]);
});
