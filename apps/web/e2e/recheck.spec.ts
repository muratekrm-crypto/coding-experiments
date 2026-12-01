import AxeBuilder from '@axe-core/playwright';
import { chromium, expect, test, type Page } from '@playwright/test';
import { openDemo, openPlace, searchFor } from './helpers';

/**
 * The independent check was run a second time, on the build that claimed to
 * have fixed what the first run found. It confirmed most of it and found
 * seven new defects (N1 to N7), two of them regressions the fixes had caused.
 * These are the tests for those seven and for the smaller things it noted in
 * passing. Run against the build the second check was made on, 41 of the 49
 * fail; the other eight pass on both builds and are here to guard what the
 * fixes must not change (one column of tools at the ordinary size, a real
 * parking record, no route button on an emergency exit, and the like).
 *
 * Screen sizes are set inside the tests: most of these defects only showed on
 * one particular size, and that size is part of the test.
 */

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

const overlap = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

async function boxes(page: Page, selector: string): Promise<Box[]> {
  return page.locator(selector).evaluateAll((nodes) =>
    nodes.map((node) => {
      const b = node.getBoundingClientRect();
      return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, width: b.width, height: b.height };
    }),
  );
}

async function box(page: Page, selector: string): Promise<Box> {
  const all = await boxes(page, selector);
  if (!all.length) throw new Error(`nothing matches ${selector}`);
  return all[0]!;
}

/** Enlarged text that scales the text alone and moves no breakpoint (Android font size, Safari text zoom). */
async function enlargeText(page: Page, percent: number) {
  await page.addStyleTag({ content: `:root{font-size:${percent}% !important}` });
}

/** What the focused element shows: its own ring, or (a search field) the ring around its field. */
async function focusRing(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    const style = getComputedStyle(el);
    const field = el.closest('.searchbar');
    return {
      what: `${el.tagName.toLowerCase()}${el.className ? `.${String(el.className).split(' ')[0]}` : ''} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}"`,
      isTool: el.classList.contains('tool'),
      focusVisible: el.matches(':focus-visible'),
      outline: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2,
      fieldRing: field ? getComputedStyle(field).boxShadow !== 'none' : false,
    };
  });
}

async function openMapTab(page: Page) {
  const tab = page.getByRole('tab', { name: 'Harita' });
  if (await tab.isVisible()) await tab.click();
  await expect(page.getByTestId('discovery-map')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
}

test.describe('re-check N1: keyboard focus is visible on every control', () => {
  test('the eight buttons over the indoor map show a focus ring', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openDemo(page);
    const seen: string[] = [];
    await page.locator('#place-search').focus();
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab');
      const ring = await focusRing(page);
      if (!ring) break;
      if (!ring.isTool) continue;
      seen.push(ring.what);
      expect(ring.focusVisible, ring.what).toBe(true);
      expect(ring.outline, `${ring.what} has no outline`).toBe(true);
    }
    // five tools and the three zoom buttons
    expect(seen).toHaveLength(8);
  });

  test('the ring is really painted: a focused tool looks different from an unfocused one', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openDemo(page);
    const tool = page.locator('.map-controls .tool').first();
    const b = (await tool.boundingBox())!;
    const clip = { x: b.x - 8, y: b.y - 8, width: b.width + 16, height: b.height + 16 };
    // Let the map come to rest, so that the only thing that changes is the ring.
    await page.waitForTimeout(700);
    const before = await page.screenshot({ clip });
    await page.locator('.indoor-map canvas').focus();
    await page.keyboard.press('Tab');
    await expect(tool).toBeFocused();
    const after = await page.screenshot({ clip });
    expect(Buffer.compare(before, after)).not.toBe(0);
    // and the ring lies outside the button, in the 8 px around it
    const style = await tool.evaluate((el) => {
      const s = getComputedStyle(el);
      return { width: parseFloat(s.outlineWidth), offset: parseFloat(s.outlineOffset), style: s.outlineStyle };
    });
    expect(style).toEqual({ width: 3, offset: 3, style: 'solid' });
  });

  for (const path of ['/', '/avm/demo-avm/', '/avm/kanyon-sisli/', '/hakkinda/']) {
    test(`every keyboard stop shows a ring: ${path}`, async ({ page }) => {
      await page.goto(path);
      if (path === '/') await expect(page.getByTestId('mall-count')).toHaveText(/\d+ AVM/);
      if (path === '/avm/demo-avm/') await expect(page.getByTestId('indoor-map')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
      const missing: string[] = [];
      let stops = 0;
      for (let i = 0; i < 45; i++) {
        await page.keyboard.press('Tab');
        const ring = await focusRing(page);
        if (!ring) break;
        stops++;
        if (!ring.focusVisible || !(ring.outline || ring.fieldRing)) missing.push(ring.what);
      }
      expect(stops).toBeGreaterThan(5);
      expect(missing).toEqual([]);
    });
  }

  test('the zoom buttons of the overview map show the same ring', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await openMapTab(page);
    await page.locator('.discovery-map canvas').focus();
    await page.keyboard.press('Tab');
    const ring = await focusRing(page);
    expect(ring?.what).toContain('Yakınlaştır');
    expect(ring?.outline).toBe(true);
  });
});

test.describe('re-check N2: the overview map on a phone', () => {
  // The minimum leaves room for another machine's fonts: with a wider default
  // font the notes above the map wrap one line more (the CI machine shows
  // 132 px at 320 x 568 where this one shows 156 px; before the fix they
  // showed about 83 px and 107 px).
  for (const [width, height, minimum] of [[360, 640, 200], [320, 568, 120], [390, 844, 330]] as const) {
    test(`${width} x ${height}: the key is closed, covers no mark, and the map has room`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await openMapTab(page);
      const toggle = page.getByTestId('map-legend-toggle');
      await expect(toggle).toBeVisible();
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(page.locator('.map-legend-list')).toBeHidden();

      const measure = () =>
        page.evaluate(() => {
          const map = (window as unknown as { __avmDiscoveryMap: { querySourceFeatures(id: string): Array<{ properties: { id: string }; geometry: { coordinates: [number, number] } }>; project(c: [number, number]): { x: number; y: number } } }).__avmDiscoveryMap;
          const frame = document.querySelector('.discovery-map')!.getBoundingClientRect();
          const legend = document.querySelector('.map-legend')!.getBoundingClientRect();
          const seen = new Set<string>();
          let marks = 0;
          let covered = 0;
          for (const feature of map.querySourceFeatures('malls')) {
            if (seen.has(feature.properties.id)) continue;
            seen.add(feature.properties.id);
            const p = map.project(feature.geometry.coordinates);
            if (p.x < 0 || p.y < 0 || p.x > frame.width || p.y > frame.height) continue;
            marks++;
            const x = frame.left + p.x;
            const y = frame.top + p.y;
            if (x >= legend.left && x <= legend.right && y >= legend.top && y <= legend.bottom) covered++;
          }
          return { marks, covered, onScreen: Math.min(window.innerHeight, frame.bottom) - frame.top, legendShare: (legend.width * legend.height) / (frame.width * frame.height) };
        });

      await expect.poll(async () => (await measure()).marks).toBeGreaterThan(140);
      const closed = await measure();
      // It was 136 of 152 marks under the key and 39 % of the map (360 x 640).
      expect(closed.covered).toBe(0);
      expect(closed.legendShare).toBeLessThan(0.08);
      // The map on screen without scrolling. Here: 228 px (360 x 640; 179 before),
      // 156 px (320 x 568; 107 before), 373 px (390 x 844; 325 before).
      expect(closed.onScreen).toBeGreaterThanOrEqual(minimum);

      // On request the key opens, and closes again.
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('.map-legend-list')).toBeVisible();
      await expect(page.locator('.map-legend-list li')).toHaveCount(6);
      await toggle.click();
      await expect(page.locator('.map-legend-list')).toBeHidden();
    });
  }

  test('beside a wide map the key is always open and has no button', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await openMapTab(page);
    await expect(page.locator('.map-legend-list')).toBeVisible();
    await expect(page.getByTestId('map-legend-toggle')).toBeHidden();
  });

  test('the page heading is still there for a screen reader on the map tab', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/');
    await openMapTab(page);
    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toHaveCount(1);
    await expect(heading).toHaveText(/AVM/);
    expect((await heading.boundingBox())!.height).toBeLessThanOrEqual(1);
  });
});

test.describe('re-check N3: a dialog is never wider than the screen', () => {
  async function overflow(page: Page) {
    return page.evaluate(() => {
      const dialog = document.querySelector('dialog[open]')!;
      const frame = dialog.getBoundingClientRect();
      const body = dialog.querySelector('.dialog-body')!;
      let worst = 0;
      let who = '';
      for (const el of dialog.querySelectorAll('*')) {
        const b = el.getBoundingClientRect();
        if (!b.width) continue;
        const out = Math.max(b.right - frame.right, frame.left - b.left);
        if (out > worst) {
          worst = out;
          who = `${el.tagName.toLowerCase()}#${el.id}.${el.className}`;
        }
      }
      return { worst: Math.round(worst), who, scrolls: body.scrollWidth - body.clientWidth, width: frame.width, screen: window.innerWidth };
    });
  }

  for (const width of [320, 344, 390]) {
    test(`report form at ${width} px: fields and the send button are inside the dialog`, async ({ page }) => {
      await page.setViewportSize({ width, height: 640 });
      await openDemo(page);
      await page.locator('.tools').getByRole('button', { name: 'Sorun bildir' }).click();
      await expect(page.locator('dialog[open]')).toBeVisible();
      const result = await overflow(page);
      // It was 40 px cut off at 320 px and 16 px at 344 px, with no way to scroll to it.
      expect(result.worst, result.who).toBeLessThanOrEqual(0);
      expect(result.scrolls).toBeLessThanOrEqual(0);
      expect(result.width).toBeLessThanOrEqual(result.screen);
      // The whole send button can be brought on screen and pressed.
      const send = page.getByTestId('report-send');
      await send.scrollIntoViewIfNeeded();
      const b = (await send.boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(width);
    });
  }

  test('with the text spacing of WCAG 1.4.12, and with text at 150 %', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openDemo(page);
    await page.addStyleTag({ content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }' });
    await page.locator('.tools').getByRole('button', { name: 'Sorun bildir' }).click();
    await expect(page.locator('dialog[open]')).toBeVisible();
    let result = await overflow(page);
    expect(result.worst, `text spacing: ${result.who}`).toBeLessThanOrEqual(0);
    await page.keyboard.press('Escape');

    await openDemo(page);
    await enlargeText(page, 150);
    await page.locator('.tools').getByRole('button', { name: 'Sorun bildir' }).click();
    await expect(page.locator('dialog[open]')).toBeVisible();
    result = await overflow(page);
    expect(result.worst, `report at 150 %: ${result.who}`).toBeLessThanOrEqual(0);
    await page.keyboard.press('Escape');
    await page.locator('.tools').getByRole('button', { name: 'Arabam nerede?' }).click();
    await expect(page.locator('dialog[open]')).toBeVisible();
    result = await overflow(page);
    expect(result.worst, `parking at 150 %: ${result.who}`).toBeLessThanOrEqual(0);
  });
});

test.describe('re-check N4: the window itself never scrolls', () => {
  test('mall list on a wide screen: End scrolls the list, not the page into emptiness', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.getByTestId('mall-count')).toHaveText(/\d+ AVM/);
    const size = await page.evaluate(() => ({ page: document.documentElement.scrollHeight, window: window.innerHeight }));
    // It was 26,064 px of page in an 800 px window.
    expect(size.page).toBeLessThanOrEqual(size.window);
    await page.keyboard.press('End');
    await page.mouse.move(900, 400);
    await page.mouse.wheel(0, 5000);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator('.app-header')).toBeInViewport();
  });

  for (const path of ['/', '/avm/demo-avm/', '/avm/kanyon-sisli/']) {
    test(`hidden screen-reader texts lie inside the control they describe: ${path}`, async ({ page }) => {
      await page.goto(path);
      if (path === '/') await expect(page.getByTestId('mall-count')).toHaveText(/\d+ AVM/);
      const stray = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.sr-only')]
          .filter((el) => {
            const parent = el.offsetParent;
            if (!parent || parent === document.body) return true;
            // within a few pixels of the element it belongs to
            const own = el.getBoundingClientRect();
            const host = parent.getBoundingClientRect();
            return own.top < host.top - 4 || own.top > host.bottom + 4;
          })
          .map((el) => el.textContent),
      );
      expect(stray).toEqual([]);
    });
  }

  test('a keyboard reaches the overview map without passing 205 cards', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.getByTestId('mall-count')).toHaveText(/\d+ AVM/);
    await expect(page.getByTestId('discovery-map')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    const link = page.getByTestId('skip-to-map');
    let presses = 0;
    while (presses < 30 && !(await link.evaluate((el) => el === document.activeElement))) {
      await page.keyboard.press('Tab');
      presses++;
    }
    // It was the 426th stop.
    expect(presses).toBeLessThan(20);
    await expect(link).toBeInViewport();
    await expect(link).toHaveText('Listeyi atla, haritaya geç');
    await page.keyboard.press('Enter');
    await expect(page.locator('.discovery-map canvas')).toBeFocused();
  });

  test('on a phone that link is not offered: the map is a tab there', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByTestId('mall-count')).toHaveText(/\d+ AVM/);
    await expect(page.getByTestId('skip-to-map')).toBeHidden();
  });
});

test.describe('re-check N5: what a place is opened for is on screen', () => {
  for (const [width, height] of [[360, 640], [390, 664], [320, 568], [390, 844]] as const) {
    test(`${width} x ${height}: "Yol tarifi al" is inside the visible panel`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openDemo(page);
      await openPlace(page, 'kahve limani');
      const button = page.getByTestId('directions');
      await expect(button).toBeVisible();
      const sheet = await box(page, '.sheet');
      const b = await box(page, '[data-testid="directions"]');
      // It was 121 to 139 px below the bottom of the panel.
      expect(b.top).toBeGreaterThanOrEqual(sheet.top);
      expect(b.bottom).toBeLessThanOrEqual(Math.min(sheet.bottom, height));
      await expect(button).toBeInViewport({ ratio: 0.97 });
      // and it works from there
      await button.click();
      await expect(page.getByTestId('route-panel')).toBeVisible();
    });
  }

  test('the buttons come before the facts, the report button after them', async ({ page }) => {
    await openDemo(page);
    await openPlace(page, 'sinema demo');
    const order = await page.getByTestId('place-details').evaluate((el) => {
      const top = (selector: string) => el.querySelector(selector)!.getBoundingClientRect().top;
      const report = [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Sorun bildir'))!;
      return { directions: top('[data-testid="directions"]'), start: top('[data-testid="start-here"]'), facts: top('.facts'), report: report.getBoundingClientRect().top };
    });
    expect(order.directions).toBeLessThan(order.facts);
    expect(order.start).toBeLessThan(order.facts);
    expect(order.report).toBeGreaterThan(order.facts);
  });

  test('an emergency exit still offers no route button anywhere', async ({ page }) => {
    await openDemo(page);
    await openPlace(page, 'acil çıkış');
    await expect(page.getByTestId('emergency-exit-note')).toBeVisible();
    await expect(page.getByTestId('directions')).toHaveCount(0);
    await expect(page.getByTestId('start-here')).toHaveCount(0);
    await expect(page.getByTestId('place-actions')).toHaveCount(0);
  });
});

test.describe('re-check N6: text at 200 %', () => {
  /** Is each tool the topmost thing at its own centre, and clear of the zoom buttons? */
  async function toolsState(page: Page) {
    const tools = await boxes(page, '.tools .tool');
    const zoom = await boxes(page, '.map-controls .tool');
    const covered = await page.locator('.tools .tool').evaluateAll((nodes) =>
      nodes
        .filter((node) => {
          const b = node.getBoundingClientRect();
          const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
          return !(top && node.contains(top));
        })
        .map((node) => node.getAttribute('aria-label') || node.textContent || ''),
    );
    return { tools: tools.length, zoom: zoom.length, collisions: tools.filter((t) => zoom.some((z) => overlap(t, z))).length, covered };
  }

  test('text scaled alone, wide screen: every tool can be clicked, none lies under the zoom buttons', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openDemo(page);
    await enlargeText(page, 200);
    await page.waitForTimeout(300);
    const state = await toolsState(page);
    expect(state.tools).toBe(5);
    expect(state.zoom).toBe(3);
    // "Gösterim" lay under the zoom buttons and could not be clicked.
    expect(state.collisions).toBe(0);
    expect(state.covered).toEqual([]);
    await page.locator('.tools').getByRole('button', { name: 'Gösterim' }).click();
    await expect(page.locator('dialog[open]')).toContainText('Gösterim');
  });

  test('a low window at ordinary text size: the tools form a second column', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 480 });
    await openDemo(page);
    const state = await toolsState(page);
    expect(state.collisions).toBe(0);
    expect(state.covered).toEqual([]);
    const columns = new Set((await boxes(page, '.tools .tool')).map((b) => Math.round(b.right)));
    expect(columns.size).toBe(2);
  });

  test('at the ordinary size and height the tools are one column, as before', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openDemo(page);
    const columns = new Set((await boxes(page, '.tools .tool')).map((b) => Math.round(b.right)));
    expect(columns.size).toBe(1);
    expect((await toolsState(page)).collisions).toBe(0);
  });

  test('text scaled alone, phone: the bars scroll away and the map gets the screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openDemo(page);
    await expect(page.locator('html')).not.toHaveAttribute('data-bars', 'tall');
    await enlargeText(page, 200);
    // The page notices that its two bars take more than a third of the window.
    await expect(page.locator('html')).toHaveAttribute('data-bars', 'tall');
    const bars = (await box(page, '.app-header')).height + (await box(page, '.mall-bar')).height;
    expect(bars).toBeGreaterThan(844 / 3);
    // Before: the bars stayed, 391 px were left, map and panel never together.
    await page.locator('.indoor-stage').evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await expect(page.locator('.app-header')).not.toBeInViewport();
    const map = await box(page, '.stage-map');
    const onScreen = Math.min(844, map.bottom) - Math.max(0, map.top);
    expect(onScreen).toBeGreaterThanOrEqual(844 * 0.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    // back at the ordinary size the bars stay put again
    await page.addStyleTag({ content: ':root{font-size:100% !important}' });
    await expect(page.locator('html')).not.toHaveAttribute('data-bars', 'tall');
  });

  test('icons grow with the text', async ({ page }) => {
    await openDemo(page);
    const icon = page.locator('.tools .tool svg').first();
    const before = (await icon.boundingBox())!.width;
    await enlargeText(page, 200);
    const after = (await icon.boundingBox())!.width;
    expect(after).toBeCloseTo(before * 2, 0);
  });

  /*
   * The setting itself: a browser whose default text size is 32 px instead of
   * 16. This is what "dynamic type" is on the web; unlike the emulation above
   * it also moves the breakpoints, which are written in rem.
   */
  /** Anything wider than the window, or than the open dialog. Strips that scroll sideways on purpose are left out. */
  async function tooWide(page: Page): Promise<string[]> {
    await page.waitForTimeout(200);
    return page.evaluate(() => {
      const dialog = document.querySelector('dialog[open]');
      const scope = dialog ?? document.body;
      const limit = dialog ? dialog.getBoundingClientRect().right : window.innerWidth;
      const out: string[] = [];
      if (document.documentElement.scrollWidth > window.innerWidth) out.push(`page ${document.documentElement.scrollWidth} px wide`);
      for (const el of scope.querySelectorAll('*')) {
        if (el.closest('.chips, .maplibregl-map')) continue;
        const b = el.getBoundingClientRect();
        if (b.width && b.right > limit + 1) out.push(`${el.tagName.toLowerCase()}.${el.getAttribute('class') ?? ''} ends at ${Math.round(b.right)}`);
      }
      return out.slice(0, 5);
    });
  }

  for (const [width, height] of [[390, 844], [360, 640], [1280, 800]] as const) {
    test(`the browser's own text size at 200 %, ${width} x ${height}: nothing is cut off, everything can be reached`, async ({ baseURL }) => {
      test.setTimeout(120_000);
      const browser = await chromium.launch({
        args: ['--blink-settings=defaultFontSize=32,defaultFixedFontSize=26'],
        ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}),
      });
      try {
        const context = await browser.newContext({ viewport: { width, height }, baseURL, locale: 'tr-TR' });
        const page = await context.newPage();

        // The mall list, its map, a mall page, the data page.
        await page.goto('/');
        await expect(page.getByTestId('mall-count')).toHaveText(/\d+ AVM/);
        expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('32px');
        expect(await tooWide(page), 'mall list').toEqual([]);
        await openMapTab(page);
        expect(await tooWide(page), 'overview map').toEqual([]);
        await page.goto('/avm/kanyon-sisli/');
        await expect(page.getByTestId('plan-pending')).toBeVisible();
        expect(await tooWide(page), 'mall page').toEqual([]);
        await page.goto('/hakkinda/');
        expect(await tooWide(page), 'data page').toEqual([]);

        // The indoor screen: the page scrolls as a whole, its bars scroll away.
        await openDemo(page);
        expect(await tooWide(page), 'indoor screen').toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(height);
        await page.locator('.indoor-stage').evaluate((el) => el.scrollIntoView({ block: 'start' }));
        await expect(page.locator('.app-header')).not.toBeInViewport();
        const map = await box(page, '.stage-map');
        expect(Math.min(height, map.bottom) - Math.max(0, map.top)).toBeGreaterThanOrEqual(height * 0.5);
        // Every floor and every tool is there and can be pressed.
        await expect(page.locator('.floor-button')).toHaveCount(6);
        const state = await toolsState(page);
        expect(state.tools).toBe(5);
        expect(state.collisions).toBe(0);
        expect(state.covered).toEqual([]);

        // Each tool's dialog or view.
        for (const name of ['Arabam nerede?', 'Gösterim', 'Sorun bildir']) {
          await page.locator('.tools').getByRole('button', { name }).click();
          await expect(page.locator('dialog[open]')).toBeVisible();
          expect(await tooWide(page), name).toEqual([]);
          await page.keyboard.press('Escape');
          await expect(page.locator('dialog[open]')).toHaveCount(0);
        }
        await page.locator('.tools').getByRole('button', { name: 'Liste görünümü' }).click();
        await expect(page.getByTestId('floor-list')).toBeVisible();
        expect(await tooWide(page), 'list of a floor').toEqual([]);

        // Search, a place, a route, choosing the start on the map.
        await page.locator('#place-search').fill('kahve');
        await expect(page.getByTestId('sheet-results')).toBeVisible();
        expect(await tooWide(page), 'search results').toEqual([]);
        await page.getByTestId('sheet-results').locator('.row').first().click();
        await expect(page.getByTestId('place-details')).toBeVisible();
        expect(await tooWide(page), 'place').toEqual([]);
        await page.getByTestId('directions').click();
        await expect(page.getByTestId('route-panel')).toBeVisible();
        // The list of starting points was 505 px wide on the 390 px screen.
        expect(await tooWide(page), 'route').toEqual([]);
        await expect(page.getByTestId('route-summary')).toBeVisible();
        await page.locator('#route-from').selectOption('__pick');
        await expect(page.getByTestId('pick-bar')).toBeVisible();
        expect(await tooWide(page), 'choosing the start').toEqual([]);
      } finally {
        await browser.close();
      }
    });
  }
});

test.describe('re-check: what was left of D4 and D14 (map and panel together)', () => {
  async function openRoute(page: Page) {
    await openPlace(page, 'sinema demo');
    await page.getByTestId('directions').click();
    await expect(page.getByTestId('route-summary')).toBeVisible();
  }

  const onScreen = (b: Box, height: number) => Math.max(0, Math.min(height, b.bottom) - Math.max(0, b.top));

  for (const [width, height] of [[844, 390], [640, 400]] as const) {
    test(`a phone held sideways, ${width} x ${height}: the map stays on screen while the steps are followed`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openDemo(page);
      await openRoute(page);
      const next = page.getByRole('button', { name: 'Sonraki', exact: true });
      await next.scrollIntoViewIfNeeded();
      for (let step = 2; step <= 4; step++) {
        await next.click();
        await expect(page.getByTestId('step-nav')).toContainText(`Adım ${step} /`);
        const map = await box(page, '.stage-map');
        const sheet = await box(page, '.sheet');
        // It was 0 px of map on screen while "Sonraki" moved it.
        expect(onScreen(map, height), `step ${step}: map on screen`).toBeGreaterThanOrEqual(height * 0.7);
        await expect(next).toBeInViewport({ ratio: 0.97 });
        await expect(page.locator('.step[aria-current="step"]')).toBeInViewport({ ratio: 0.9 });
        // side by side, not one over the other
        expect(overlap(map, sheet)).toBe(false);
        expect(Math.min(map.width, sheet.width)).toBeGreaterThanOrEqual(318);
      }
      // every floor is still in reach, and the page does not scroll sideways
      await expect(page.locator('.floor-button')).toHaveCount(6);
      for (const b of await boxes(page, '.floor-button')) expect(onScreen(b, height)).toBeGreaterThan(30);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  test('a tall phone: with a place or a route open the map keeps close to a third of the screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openDemo(page);
    await openPlace(page, 'sinema demo');
    let map = await box(page, '.stage-map');
    let sheet = await box(page, '.sheet');
    // It was 192 px beside a 311 px panel. (The map's floor is 30 % of the
    // screen, 253 px; the panel's is 12rem, 192 px, whatever the fonts.)
    expect(onScreen(map, 844)).toBeGreaterThanOrEqual(250);
    expect(onScreen(sheet, 844)).toBeGreaterThanOrEqual(190);
    await page.getByTestId('directions').click();
    await expect(page.getByTestId('route-summary')).toBeVisible();
    map = await box(page, '.stage-map');
    sheet = await box(page, '.sheet');
    expect(onScreen(map, 844)).toBeGreaterThanOrEqual(250);
    expect(onScreen(sheet, 844)).toBeGreaterThanOrEqual(190);
    expect(overlap(map, sheet)).toBe(false);
  });

  test('a tall phone: a long list of results leaves the map on screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openDemo(page);
    await page.locator('.chips').getByRole('button', { name: 'WC' }).click();
    await expect(page.getByTestId('sheet-results')).toBeVisible();
    // With this machine's fonts nothing scrolls at all; a wider font may wrap
    // the banner by a line, hence the allowance.
    expect(await page.locator('.indoor').evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(48);
    expect(onScreen(await box(page, '.stage-map'), 844)).toBeGreaterThanOrEqual(140);
    expect(onScreen(await box(page, '.sheet'), 844)).toBeGreaterThanOrEqual(240);
    expect(overlap(await box(page, '.sheet'), await box(page, '.stage-map'))).toBe(false);
  });
});

test.describe('re-check N7 and what else it noted', () => {
  test('N7: the regions of the overview page have names of their own', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('mall-count')).toHaveText(/\d+ AVM/);
    await openMapTab(page);
    const results = await new AxeBuilder({ page }).withRules(['landmark-unique']).analyze();
    expect(results.violations.map((v) => v.nodes.map((n) => n.target.join(' ')).join(' | '))).toEqual([]);
    await expect(page.locator('.discovery-map canvas')).toHaveAttribute('aria-label', 'İstanbul AVM haritası');
  });

  test('N7: on a 360 x 640 phone the results cover neither the floor bar nor the map', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await openDemo(page);
    for (const run of ['search', 'chip'] as const) {
      if (run === 'search') await searchFor(page, 'sinema');
      else {
        await page.locator('#place-search').fill('');
        await page.locator('.chips').getByRole('button', { name: 'WC' }).click();
        await expect(page.getByTestId('sheet-results')).toBeVisible();
      }
      const sheet = await box(page, '.sheet');
      // It hung 149 px out of its row, over the floor bar and half of the map.
      expect(overlap(sheet, await box(page, '.floors')), `${run}: over the floor bar`).toBe(false);
      expect(overlap(sheet, await box(page, '.stage-map')), `${run}: over the map`).toBe(false);
      // The screen scrolls instead, and the map can be brought into view.
      const scroll = await page.locator('.indoor').evaluate((el) => el.scrollHeight - el.clientHeight);
      expect(scroll).toBeGreaterThan(0);
      await page.locator('.stage-map').scrollIntoViewIfNeeded();
      await expect(page.locator('.stage-map')).toBeInViewport({ ratio: 0.5 });
    }
  });

  test('N7: English says in English where the car-park entrance opens to', async ({ page }) => {
    await openDemo(page);
    await page.getByRole('button', { name: 'EN — Switch to English' }).click();
    await openPlace(page, 'Otopark Girişi');
    const details = page.getByTestId('place-details');
    // The street keeps its name; the app's own remark in brackets is translated.
    await expect(details).toContainText('Örnek Sokak (vehicles)');
    await expect(details).not.toContainText('(araç)');
  });

  test('a parking record written by hand cannot put an emergency exit into the start list', async ({ page }) => {
    await page.goto('/avm/demo-avm/');
    const exit = await page.evaluate(async () => {
      const data = await (await fetch('/packs/demo-avm.json')).json();
      const place = data.places.find((p: { facility: string | null }) => p.facility === 'emergency_exit');
      localStorage.setItem('avm.parked.demo-avm', JSON.stringify({ level: place.level, placeId: place.id, zone: 'Acil Çıkış', note: '', savedAt: new Date().toISOString() }));
      return place.id as string;
    });
    await openDemo(page);
    await openPlace(page, 'sinema demo');
    await page.getByTestId('directions').click();
    await expect(page.getByTestId('route-panel')).toBeVisible();
    const options = await page.locator('#route-from option').evaluateAll((nodes) => nodes.map((n) => `${(n as HTMLOptionElement).value} ${n.textContent}`));
    expect(options.length).toBeGreaterThan(4);
    expect(options.filter((o) => /Acil|__parked/.test(o) || o.includes(exit))).toEqual([]);
    // The parking dialog does not claim a saved spot either.
    await page.getByRole('button', { name: 'Rotayı kapat' }).click().catch(() => undefined);
    await page.locator('.tools').getByRole('button', { name: 'Arabam nerede?' }).click();
    await expect(page.locator('dialog[open]')).toBeVisible();
    await expect(page.getByTestId('parked-saved')).toHaveCount(0);
  });

  test('a real parking record still works', async ({ page }) => {
    await openDemo(page);
    await page.locator('.tools').getByRole('button', { name: 'Arabam nerede?' }).click();
    await page.locator('dialog[open]').getByRole('button', { name: 'Kaydet' }).click();
    await expect(page.getByTestId('parked-saved')).toBeVisible();
    await page.reload();
    await expect(page.getByTestId('indoor-map')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    await page.locator('.tools').getByRole('button', { name: 'Arabam nerede?' }).click();
    await expect(page.getByTestId('parked-saved')).toBeVisible();
  });

  test('a floor named in the search: "wc 2. kat" lists the toilets of that floor', async ({ page }) => {
    await openDemo(page);
    await searchFor(page, 'wc 2. kat');
    const rows = page.getByTestId('sheet-results').locator('.row');
    expect(await rows.count()).toBeGreaterThan(1);
    for (const text of await rows.allTextContents()) expect(text).toContain('2. Kat');
    await searchFor(page, 'acil çıkış 1. kat');
    await expect(page.getByTestId('sheet-results').locator('.row')).toHaveCount(1);
    await expect(page.getByTestId('sheet-results').locator('.row')).toContainText('1. Kat');
  });

  test('the mall list forgives a slip of the finger, and says so', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('mall-count')).toHaveText(/\d+ AVM/);
    const search = page.locator('#mall-search');
    await search.fill('kanyn');
    // It was "0 AVM": the mall list did not forgive what the search inside a mall forgives.
    await expect(page.locator('.mall-card:not(.demo) .mall-name')).toHaveText([/^Kanyon/]);
    await expect(page.getByTestId('close-matches')).toBeVisible();
    await search.fill('akmerkz');
    await expect(page.locator('.mall-card:not(.demo) .mall-name').first()).toHaveText(/^Akmerkez/);
    await expect(page.getByTestId('close-matches')).toBeVisible();
    // typed correctly: no remark
    await search.fill('kanyon');
    await expect(page.locator('.mall-card:not(.demo) .mall-name').first()).toHaveText(/^Kanyon/);
    await expect(page.getByTestId('close-matches')).toHaveCount(0);
    // nothing near: nothing invented
    await search.fill('zzqqxxy');
    await expect(page.getByTestId('mall-count')).toHaveText(/^0 AVM/);
    await expect(page.getByTestId('close-matches')).toHaveCount(0);
  });

  test('right to left: the overview map keeps its buttons off its credit', async ({ page }) => {
    await page.goto('/');
    await openMapTab(page);
    await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
    const zoom = await box(page, '.discovery-map .maplibregl-ctrl-group');
    const credit = await box(page, '.map-attribution');
    const legend = await box(page, '.map-legend');
    expect(overlap(zoom, credit)).toBe(false);
    expect(overlap(zoom, legend)).toBe(false);
    // mirrored: the buttons are in the left half now
    expect(zoom.right).toBeLessThan((await box(page, '.discovery-map')).left + (await box(page, '.discovery-map')).width / 2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test('right to left: nothing on the indoor screen lies over anything else', async ({ page }) => {
    await openDemo(page);
    await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
    await page.waitForTimeout(200);
    const tools = await boxes(page, '.tools .tool');
    const zoom = await boxes(page, '.map-controls .tool');
    const floors = await box(page, '.floors');
    const name = await box(page, '.floor-name');
    expect(tools.some((t) => zoom.some((z) => overlap(t, z)))).toBe(false);
    expect(zoom.some((z) => overlap(z, floors))).toBe(false);
    expect(tools.some((t) => overlap(t, name))).toBe(false);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
