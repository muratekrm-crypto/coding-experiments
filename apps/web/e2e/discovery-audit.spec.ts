import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Regression tests for what an independent check of the prototype found on
 * the mall list, the overview map, the mall pages, the about page and the
 * page titles. Each test fails on the build as it was before the fix.
 */

interface Mall {
  id: string;
  name: string;
  side: string | null;
  lat: number | null;
  lon: number | null;
  aliases: string[];
  website_status: string | null;
}

const HERE = { latitude: 41.063, longitude: 28.809 }; // a point in Başakşehir
const SITE_TR = 'İstanbul AVM Haritaları';
const SITE_EN = 'İstanbul Mall Maps';
const OSM_COPYRIGHT = 'https://www.openstreetmap.org/copyright';

async function registry(page: Page): Promise<Mall[]> {
  // The test runner's own request: it does not pass through the page.
  return (await (await page.request.get('/data/registry.json')).json()).malls as Mall[];
}

async function openList(page: Page) {
  await page.goto('/');
  await expect(page.getByTestId('mall-count')).toHaveText(/\d+ AVM/);
  // The overview map loads its own data (district outlines, letter shapes) even
  // while its tab is hidden: let it finish, so that what a test records
  // afterwards is only what the visitor's own actions cause.
  await expect(page.getByTestId('discovery-map')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await page.waitForLoadState('networkidle');
}

/** The list and the map are tabs below 60rem and sit side by side above it. */
const hasTabs = (page: Page) => page.viewportSize()!.width < 960;

async function showMap(page: Page) {
  if (hasTabs(page)) await page.getByRole('tab', { name: 'Harita' }).click();
  await expect(page.getByTestId('discovery-map')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
}

function distanceKm(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad;
  const dLon = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** WCAG relative luminance and contrast ratio of two CSS colours ("rgb(r, g, b)" or "#rrggbb"). */
function channels(colour: string): [number, number, number] {
  const hex = /^#([0-9a-f]{6})$/i.exec(colour.trim());
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1]!.slice(i, i + 2), 16)) as [number, number, number];
  const rgb = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(colour.trim());
  if (!rgb) throw new Error(`cannot read the colour "${colour}"`);
  return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
}

function luminance(colour: string): number {
  const [r, g, b] = channels(colour).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const sameColour = (a: string, b: string) => channels(a).join() === channels(b).join();

test.describe('nothing is fetched behind the visitor\'s back', () => {
  test.use({ geolocation: HERE, permissions: ['geolocation'] });

  test('"Yakınımda" sorts the list on the device and makes no network request', async ({ page }) => {
    const malls = await registry(page);
    await openList(page);
    const nearest = malls
      .filter((m) => m.lat !== null && m.lon !== null)
      .sort((a, b) => distanceKm([HERE.longitude, HERE.latitude], [a.lon!, a.lat!]) - distanceKm([HERE.longitude, HERE.latitude], [b.lon!, b.lat!]))[0]!;

    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));

    const nearMe = page.getByRole('button', { name: 'Yakınımda' });
    await nearMe.scrollIntoViewIfNeeded();
    await nearMe.click();
    // What happens to the location is said on screen, not only in a tooltip.
    await expect(page.getByTestId('near-note')).toContainText('hiçbir yere gönderilmez');
    const first = page.locator('.mall-card:not(.demo)').first();
    await expect(first.locator('.mall-name')).toHaveText(nearest.name);
    await expect(first.locator('.mall-sub')).toContainText('km');
    // Read on down the sorted list, as someone looking for a mall would.
    await page.locator('.mall-card').nth(12).scrollIntoViewIfNeeded();
    await page.locator('.mall-card').last().scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);

    // Before the fix the page fetched the pages of the nearest malls here.
    expect(requests).toEqual([]);
  });

  test('typing a search, and hovering, focusing or touching a card, make no network request', async ({ page, isMobile }) => {
    await openList(page);
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));

    await page.locator('#mall-search').fill('kanyon');
    await expect(page.locator('.mall-card:not(.demo) .mall-name').first()).toContainText('Kanyon');
    await page.waitForTimeout(800);
    await page.locator('#mall-search').fill('');
    await expect(page.locator('.mall-card')).not.toHaveCount(1);

    const card = page.locator('.mall-card:not(.demo) .mall-link');
    await card.nth(3).hover();
    await card.nth(5).focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    if (isMobile) {
      // A finger laid on a card and lifted without a tap.
      const box = (await card.nth(1).boundingBox())!;
      const session = await page.context().newCDPSession(page);
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + 30, y: box.y + 20 }] });
      await page.waitForTimeout(300);
      await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    }
    await page.locator('.mall-card').last().scrollIntoViewIfNeeded();
    await page.waitForTimeout(1500);

    expect(requests).toEqual([]);
  });

  test('the promises of the privacy notice hold: no cookie, and only this app\'s keys in storage', async ({ page, context }) => {
    await openList(page);
    await page.locator('.mall-card:not(.demo) .fav').first().click();
    await page.getByRole('button', { name: 'Yakınımda' }).click();
    await expect(page.getByTestId('near-note')).toBeVisible();
    await page.goto('/hakkinda/');
    await expect(page.getByTestId('privacy')).toContainText('Çerez, analitik, reklam ya da izleme kodu yoktur');
    await expect(page.getByTestId('privacy')).toContainText('AVM sayfaları siz açmadan önceden yüklenmez');
    expect(await context.cookies()).toEqual([]);
    const keys = await page.evaluate(() => Object.keys(window.localStorage));
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.every((key) => key.startsWith('avm.'))).toBe(true);
    // The position itself is never written anywhere.
    const stored = await page.evaluate(() => JSON.stringify({ ...window.localStorage, ...window.sessionStorage }));
    expect(stored).not.toContain('41.06');
    expect(stored).not.toContain('28.80');
  });
});

test.describe('missing data is shown as missing', () => {
  test('a mall page lists hours, parking and public transport as unknown, with the reason', async ({ page }) => {
    await page.goto('/avm/kanyon-sisli/');
    for (const row of ['mall-hours', 'mall-parking', 'mall-transit']) {
      await expect(page.getByTestId(row)).toContainText('Bilinmiyor');
      await expect(page.getByTestId(row)).toContainText('henüz bir kaynak kaydedilmedi');
    }
    const terms = await page.locator('dl.facts dt').allTextContents();
    expect(terms).toEqual(expect.arrayContaining(['Çalışma saatleri', 'Otopark', 'Toplu taşıma']));
    await page.getByTestId('lang-toggle').click();
    await expect(page.getByTestId('mall-parking')).toContainText('Unknown');
    await expect(page.getByTestId('mall-parking')).toContainText('No source has been recorded');
  });

  test('the map says how many malls it cannot show, counted from the data', async ({ page }) => {
    const malls = await registry(page);
    const unplaced = (list: Mall[]) => list.filter((m) => m.lat === null || m.lon === null).length;
    expect(unplaced(malls)).toBeGreaterThan(0);
    await openList(page);
    await showMap(page);
    await expect(page.getByTestId('map-missing')).toContainText(`${unplaced(malls)} AVM haritada yok`);
    await expect(page.getByTestId('map-missing')).toContainText('listede');

    // The count follows the filter, because it is counted from what is listed.
    if (hasTabs(page)) await page.getByRole('tab', { name: 'Liste' }).click();
    await page.locator('#f-side').selectOption('Anadolu');
    const anatolian = malls.filter((m) => m.side === 'Anadolu');
    await expect(page.getByTestId('mall-count')).toHaveText(`${anatolian.length} AVM`);
    if (hasTabs(page)) await page.getByRole('tab', { name: 'Harita' }).click();
    await expect(page.getByTestId('map-missing')).toContainText(`${unplaced(anatolian)} AVM haritada yok`);

    // And the marks on the map are exactly the malls that have a position.
    const drawn = await page.evaluate(async () => {
      const map = (window as unknown as { __avmDiscoveryMap: { getSource(id: string): { getData(): Promise<{ features: unknown[] }> } } }).__avmDiscoveryMap;
      return (await map.getSource('malls').getData()).features.length;
    });
    expect(drawn).toBe(anatolian.length - unplaced(anatolian));

    if (hasTabs(page)) {
      await page.getByTestId('map-missing').getByRole('button', { name: 'Listeyi aç' }).click();
      await expect(page.locator('.mall-card').first()).toBeVisible();
    }
  });

  test('in the list, a mall without a position says so, and "Yakınımda" shows its distance as unknown', async ({ page, context }) => {
    const malls = await registry(page);
    const unplaced = malls.filter((m) => m.lat === null || m.lon === null).length;
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation(HERE);
    await openList(page);
    await expect(page.locator('.position-tag')).toHaveCount(unplaced);
    await expect(page.locator('.position-tag').first()).toHaveText('Konumu bilinmiyor');
    await page.getByRole('button', { name: 'Yakınımda' }).click();
    await expect(page.getByTestId('near-note')).toBeVisible();
    const subs = await page.locator('.mall-card:not(.demo) .mall-sub').allTextContents();
    expect(subs.filter((s) => s.includes('uzaklık bilinmiyor'))).toHaveLength(unplaced);
    expect(subs.filter((s) => / km$/.test(s))).toHaveLength(malls.length - unplaced);
    // They come after every mall whose distance is known.
    expect(subs.slice(-unplaced).every((s) => s.includes('uzaklık bilinmiyor'))).toBe(true);
  });
});

test.describe('grade letters can be read', () => {
  async function letterColours(page: Page, selector: string) {
    return page.locator(selector).evaluateAll((nodes) =>
      nodes.map((node) => {
        const style = getComputedStyle(node);
        return { letter: node.textContent ?? '', ink: style.color, fill: style.backgroundColor };
      }),
    );
  }

  /** Reads a `['match', ['get', 'grade'], key, value, …, fallback]` paint expression for one grade. */
  function forGrade(expression: unknown, grade: string): string {
    if (typeof expression === 'string') return expression;
    const parts = expression as unknown[];
    for (let i = 2; i < parts.length - 1; i += 2) if (parts[i] === grade) return parts[i + 1] as string;
    return parts[parts.length - 1] as string;
  }

  for (const mode of ['normal', 'high contrast'] as const) {
    test(`every grade letter has a contrast of at least 4.5 : 1, in the list, the legends and on the map (${mode})`, async ({ page }) => {
      await openList(page);
      if (mode === 'high contrast') {
        await page.getByRole('button', { name: 'Yüksek karşıtlık' }).click();
        await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
      }

      // 1. The badges on the cards: every grade that occurs in the registry.
      const badges = await letterColours(page, '.mall-card .grade-letter');
      const gradesInList = [...new Set(badges.map((b) => b.letter))].sort();
      expect(gradesInList).toEqual(['?', 'B', 'C', 'D', 'E']);
      for (const badge of badges) {
        expect(contrast(badge.ink, badge.fill), `list badge ${badge.letter}: ${badge.ink} on ${badge.fill}`).toBeGreaterThanOrEqual(4.5);
      }

      // 2. The key in the list.
      await page.getByTestId('grade-help').locator('summary').click();
      const key = await letterColours(page, '[data-testid="grade-help"] .grade-letter');
      expect(key.map((k) => k.letter)).toEqual(['A', 'B', 'C', 'D', 'E', '?']);
      for (const item of key) {
        expect(contrast(item.ink, item.fill), `list key ${item.letter}: ${item.ink} on ${item.fill}`).toBeGreaterThanOrEqual(4.5);
      }

      // 3. The legend on the map, and the marks the map really draws.
      await showMap(page);
      const legend = await letterColours(page, '.map-legend li:not([data-grade="DEMO"]) .grade-letter');
      expect(legend.map((l) => l.letter)).toEqual(['B', 'C', 'D', 'E', '?']);
      // Switching contrast rebuilds the map: wait for its style before reading it.
      await expect
        .poll(() => page.evaluate(() => (window as unknown as { __avmDiscoveryMap: { isStyleLoaded(): boolean } }).__avmDiscoveryMap.isStyleLoaded()))
        .toBe(true);
      const paint = await page.evaluate(() => {
        const map = (window as unknown as { __avmDiscoveryMap: { getPaintProperty(layer: string, name: string): unknown } }).__avmDiscoveryMap;
        return { fill: map.getPaintProperty('mall-dots', 'circle-color'), ink: map.getPaintProperty('mall-letters', 'text-color') };
      });
      for (const item of legend) {
        expect(contrast(item.ink, item.fill), `map legend ${item.letter}: ${item.ink} on ${item.fill}`).toBeGreaterThanOrEqual(4.5);
        const fill = forGrade(paint.fill, item.letter);
        const ink = forGrade(paint.ink, item.letter);
        expect(contrast(ink, fill), `map mark ${item.letter}: ${ink} on ${fill}`).toBeGreaterThanOrEqual(4.5);
        // The legend shows the colours of the marks it explains.
        expect(sameColour(fill, item.fill), `mark and legend fill for ${item.letter}: ${fill} / ${item.fill}`).toBe(true);
        expect(sameColour(ink, item.ink), `mark and legend letter for ${item.letter}: ${ink} / ${item.ink}`).toBe(true);
      }
    });
  }

  test('the list explains its letters without the map', async ({ page }) => {
    await openList(page);
    const help = page.getByTestId('grade-help');
    await expect(help.locator('summary')).toHaveText('Harfler ne anlama geliyor?');
    await expect(help.locator('.grade-key')).toBeHidden();
    await help.locator('summary').click();
    for (const meaning of ['İşletme CAD/IMDF verisi', 'Resmî vektör / etkileşimli harita', 'Resmî görsel kat planı', 'Yalnızca mağaza rehberi', 'Yayımlanmış veri yok', 'Değerlendirilemedi']) {
      await expect(help).toContainText(meaning);
    }
    await expect(help).toContainText('Makine değerlendirmesidir');
  });
});

test.describe('small screens', () => {
  for (const width of [390, 320]) {
    test(`at ${width} px every filter is on screen and nothing scrolls sideways`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
      await openList(page);
      const controls = [
        page.locator('#f-district'),
        page.locator('#f-side'),
        page.locator('#f-grade'),
        page.getByRole('button', { name: 'Favoriler', exact: true }),
        page.getByRole('button', { name: 'Yakınımda' }),
      ];
      for (const control of controls) {
        // No scrolling of any kind first: where the control is when the page opens.
        const box = (await control.boundingBox())!;
        expect(box.x, 'left edge').toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, 'right edge').toBeLessThanOrEqual(width);
        expect(box.width).toBeGreaterThan(40);
      }
      const sideways = await page.evaluate(() => ({
        page: document.documentElement.scrollWidth - window.innerWidth,
        filters: (() => {
          const el = document.querySelector('[data-testid="filters"]')!;
          return el.scrollWidth - el.clientWidth;
        })(),
      }));
      expect(sideways.page).toBeLessThanOrEqual(0);
      expect(sideways.filters).toBeLessThanOrEqual(0);

      // The list is not squeezed into what the controls leave: the page scrolls as a whole.
      const card = page.locator('.mall-card:not(.demo)').nth(2);
      await card.scrollIntoViewIfNeeded();
      await expect(card).toBeInViewport({ ratio: 1 });
      const inner = await page.locator('.mall-list').evaluate((el) => el.scrollHeight - el.clientHeight);
      expect(inner).toBeLessThanOrEqual(1);
    });
  }
});

test.describe('enlarged text', () => {
  test('with text at 200 % on a phone nothing runs off the side and the language switch stays within reach', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ['/', '/avm/212-outlet-bagcilar/', '/hakkinda/', '/boyle-bir-sayfa-yok/']) {
      await page.goto(path);
      if (path === '/') await expect(page.getByTestId('mall-count')).toHaveText(/\d+ AVM/);
      await page.waitForLoadState('networkidle');
      // Sizes are in rem throughout, so this is what a doubled default font size does.
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      if (path === '/') await page.getByTestId('grade-help').locator('summary').click();
      const measured = await page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        const offenders = [...document.querySelectorAll('body *')]
          .filter((el) => {
            const box = el.getBoundingClientRect();
            return box.width > 0 && box.right > width + 1 && !el.closest('.discovery-map, .sr-only, .skip-link');
          })
          .slice(0, 5)
          .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} (${Math.round(el.getBoundingClientRect().right)} px)`);
        return { width, scrollWidth: document.documentElement.scrollWidth, offenders };
      });
      expect(measured.offenders, path).toEqual([]);
      expect(measured.scrollWidth, path).toBeLessThanOrEqual(measured.width);
      const toggle = (await page.getByTestId('lang-toggle').boundingBox())!;
      expect(toggle.x, path).toBeGreaterThanOrEqual(0);
      expect(toggle.x + toggle.width, path).toBeLessThanOrEqual(measured.width);
    }
  });
});

test.describe('languages', () => {
  test('a Turkish mall page says that source notes are in English, marks them as English, and translates the fixed words', async ({ page }) => {
    await page.goto('/avm/212-outlet-bagcilar/');
    const article = page.getByTestId('mall-page');
    await expect(page.getByTestId('notes-in-english')).toContainText('yalnızca İngilizce');
    await expect(article.locator('.evidence')).toHaveAttribute('lang', 'en');
    await expect(article.locator('.evidence li').first()).toContainText('official website');
    // Every sentence the registry wrote sits inside an element marked as English.
    const unmarked = await article.evaluate((root) => {
      const phrases = ['official website answered', 'listed by AYD', 'The official site publishes', 'point-in-polygon'];
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const out: string[] = [];
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent ?? '';
        if (phrases.some((p) => text.includes(p)) && !node.parentElement?.closest('[lang="en"]')) out.push(text);
      }
      return out;
    });
    expect(unmarked).toEqual([]);
    await expect(article).toContainText('Diğer adları');
    await expect(article).not.toContainText('a.k.a.');
    await expect(page.getByTestId('website-status')).toHaveText('Taramada okunabildi');

    await page.getByTestId('lang-toggle').click();
    await expect(page.getByTestId('notes-in-english')).toHaveCount(0);
    await expect(article).toContainText('Also known as');
    await expect(page.getByTestId('website-status')).toHaveText('Read by the survey');
  });

  test('every website state the registry uses is shown in Turkish', async ({ page }) => {
    const malls = await registry(page);
    const example = new Map<string, string>();
    for (const mall of malls) if (mall.website_status && !example.has(mall.website_status)) example.set(mall.website_status, mall.id);
    expect(example.size).toBeGreaterThan(1);
    for (const [status, id] of example) {
      await page.goto(`/avm/${id}/`);
      const shown = page.getByTestId('website-status');
      await expect(shown, status).toBeVisible();
      await expect(shown.locator('[lang="en"]'), `"${status}" has no Turkish wording`).toHaveCount(0);
      await expect(shown).not.toHaveText(status);
    }
  });

  test('an address that is not a page gets a Turkish page with a way back, and follows the language switch', async ({ page }) => {
    for (const path of ['/boyle-bir-sayfa-yok/', '/avm/olmayan-avm/']) {
      const response = await page.goto(path);
      expect(response!.status()).toBe(404);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sayfa bulunamadı');
      await expect(page).toHaveTitle(`Sayfa bulunamadı — ${SITE_TR}`);
      await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
    }
    await page.getByTestId('lang-toggle').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
    await expect(page).toHaveTitle(`Page not found — ${SITE_EN}`);
    await page.getByTestId('lang-toggle').click();
    await page.getByRole('link', { name: 'AVM listesine dön' }).click();
    await expect(page.getByTestId('mall-count')).toHaveText(/\d+ AVM/);
  });

  test('the overview map names its own buttons in the language on screen', async ({ page }) => {
    await openList(page);
    await showMap(page);
    const map = page.getByTestId('discovery-map');
    await expect(map.getByRole('button', { name: 'Yakınlaştır' })).toBeVisible();
    await expect(map.getByRole('button', { name: 'Uzaklaştır' })).toBeVisible();
    // A name of its own: the section around the map is the one called "Harita".
    await expect(map.locator('canvas')).toHaveAttribute('aria-label', 'İstanbul AVM haritası');
    const before = await page.evaluate(() => (window as unknown as { __avmDiscoveryMap: { getZoom(): number } }).__avmDiscoveryMap.getZoom());
    await map.getByRole('button', { name: 'Yakınlaştır' }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __avmDiscoveryMap: { getZoom(): number } }).__avmDiscoveryMap.getZoom())).toBeGreaterThan(before + 0.9);
    await page.getByTestId('lang-toggle').click();
    await expect(map.getByRole('button', { name: 'Zoom in' })).toBeVisible();
    await expect(map.locator('canvas')).toHaveAttribute('aria-label', 'Map of İstanbul malls');
    // The switch renamed the buttons in place: the map kept where the visitor had moved to.
    const after = await page.evaluate(() => (window as unknown as { __avmDiscoveryMap: { getZoom(): number } }).__avmDiscoveryMap.getZoom());
    expect(after).toBeGreaterThan(before + 0.9);
  });
});

test.describe('page titles', () => {
  test('every page has a title of its own', async ({ page }) => {
    const titles: string[] = [];
    const expected: Array<[string, string]> = [
      ['/', `AVM listesi ve haritası — ${SITE_TR}`],
      ['/avm/kanyon-sisli/', `Kanyon AVM — ${SITE_TR}`],
      ['/avm/istinyepark-sariyer/', `İstinyePark — ${SITE_TR}`],
      ['/avm/demo-avm/', `Demo AVM (örnek veri) — ${SITE_TR}`],
      ['/hakkinda/', `Veri, doğruluk ve gizlilik — ${SITE_TR}`],
    ];
    for (const [path, title] of expected) {
      await page.goto(path);
      await expect(page).toHaveTitle(title);
      titles.push(await page.title());
    }
    expect(new Set(titles).size).toBe(titles.length);
  });

  test('the title is in the page as it is served, before any script runs', async ({ page }) => {
    for (const [path, title] of [
      ['/', `AVM listesi ve haritası — ${SITE_TR}`],
      ['/avm/kanyon-sisli/', `Kanyon AVM — ${SITE_TR}`],
      ['/avm/demo-avm/', `Demo AVM (örnek veri) — ${SITE_TR}`],
      ['/hakkinda/', `Veri, doğruluk ve gizlilik — ${SITE_TR}`],
    ] as const) {
      const html = await (await page.request.get(path)).text();
      expect(html).toContain(`<title>${title}</title>`);
    }
  });

  test('the title follows the language switch and navigation inside the app', async ({ page }) => {
    await openList(page);
    await page.getByTestId('lang-toggle').click();
    await expect(page).toHaveTitle(`Mall list and map — ${SITE_EN}`);
    // Open a mall from the list: a navigation inside the app, without a page load.
    await page.locator('#mall-search').fill('kanyon');
    await page.locator('.mall-card:not(.demo) .mall-link').first().click();
    await expect(page.getByTestId('mall-page')).toBeVisible();
    // A moment for the framework to finish the navigation: its late title must not win.
    await page.waitForTimeout(500);
    await expect(page).toHaveTitle(`Kanyon AVM — ${SITE_EN}`);
    // Back to the list, still in English: the title must not fall back to the page's static Turkish one.
    await page.getByRole('link', { name: 'Back' }).click();
    await expect(page.getByTestId('mall-count')).toHaveText(/\d+ malls/);
    await page.waitForTimeout(500);
    await expect(page).toHaveTitle(`Mall list and map — ${SITE_EN}`);
    await page.getByRole('link', { name: 'Data & privacy' }).click();
    await expect(page.getByTestId('privacy')).toBeVisible();
    await page.waitForTimeout(500);
    await expect(page).toHaveTitle(`Data, accuracy and privacy — ${SITE_EN}`);
    await page.getByTestId('lang-toggle').click();
    await expect(page).toHaveTitle(`Veri, doğruluk ve gizlilik — ${SITE_TR}`);
    await page.getByRole('link', { name: 'Geri' }).click();
    await expect(page.getByTestId('mall-count')).toHaveText(/\d+ AVM/);
    await page.waitForTimeout(500);
    await expect(page).toHaveTitle(`AVM listesi ve haritası — ${SITE_TR}`);
    // The sample venue says it is sample data in its title, in both languages.
    await page.goto('/avm/demo-avm/');
    await expect(page).toHaveTitle(`Demo AVM (örnek veri) — ${SITE_TR}`);
    await page.getByTestId('lang-toggle').click();
    await expect(page).toHaveTitle(`Demo AVM (sample data) — ${SITE_EN}`);
  });
});

test.describe('attribution, privacy notice and wording', () => {
  test('the OpenStreetMap credit is a link to the licence page wherever its data is shown', async ({ page }) => {
    await openList(page);
    const inList = page.getByTestId('list-credit').getByRole('link');
    await expect(inList).toHaveText('© OpenStreetMap katkıda bulunanları');
    await expect(inList).toHaveAttribute('href', OSM_COPYRIGHT);
    await expect(page.getByTestId('list-credit')).toContainText('ODbL');
    await showMap(page);
    const onMap = page.getByTestId('map-credit').getByRole('link');
    await expect(onMap).toBeVisible();
    await expect(onMap).toHaveAttribute('href', OSM_COPYRIGHT);

    await page.goto('/avm/kanyon-sisli/');
    await expect(page.getByTestId('mall-credit').getByRole('link')).toHaveAttribute('href', OSM_COPYRIGHT);
    await page.goto('/hakkinda/');
    const about = page.getByTestId('about-sources').getByRole('link');
    await expect(about).toHaveAttribute('href', OSM_COPYRIGHT);
    await expect(page.getByTestId('about-sources')).toContainText('ODbL');
    await page.getByTestId('lang-toggle').click();
    await expect(about).toHaveText('© OpenStreetMap contributors');
  });

  test('the privacy notice is a draft that says what is still missing, and invents no operator', async ({ page }) => {
    await page.goto('/hakkinda/');
    const privacy = page.getByTestId('privacy');
    await expect(privacy.getByRole('heading', { level: 2 })).toContainText('taslağı');
    await expect(privacy).toContainText('işletecek kişi ya da kuruluş henüz belirlenmediği');
    const open = page.getByTestId('privacy-todo').locator('li');
    await expect(open).toHaveCount(5);
    await expect(open.first()).toContainText('Veri sorumlusunun kimliği');
    await expect(page.getByTestId('privacy-todo')).toContainText('11. maddesindeki haklarınızı');
    await page.getByTestId('lang-toggle').click();
    await expect(privacy.getByRole('heading', { level: 2 })).toContainText('draft');
    await expect(open.first()).toContainText('data controller');
  });

  test('the heading of the list claims nothing that is not true, and the header tools are named for what they are', async ({ page }) => {
    await openList(page);
    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toHaveText('İstanbul\'daki AVM\'ler ve kat planlarının durumu');
    await expect(heading).not.toContainText('doğrulanmış');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /hiçbir gerçek AVM'nin doğrulanmış haritası yoktur/);
    await expect(page.getByRole('navigation', { name: 'Bilgi ve görünüm ayarları' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Dil', exact: true })).toHaveCount(0);
    await page.getByTestId('lang-toggle').click();
    await expect(heading).not.toContainText('Verified');
    await expect(page.getByRole('navigation', { name: 'Information and display settings' })).toBeVisible();
  });
});

test.describe('accessibility of the new parts (axe-core, WCAG 2.2 AA rules)', () => {
  const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
  const violations = async (page: Page) =>
    (await new AxeBuilder({ page }).withTags(TAGS).analyze()).violations.map(
      (v) => `${v.id} [${v.impact}] ${v.help}: ${v.nodes.slice(0, 4).map((n) => n.target.join(' ')).join(' | ')}`,
    );

  test('the list with its key open and "Yakınımda" on, then the map with its note', async ({ page, context }) => {
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation(HERE);
    await openList(page);
    await page.getByTestId('grade-help').locator('summary').click();
    await page.getByRole('button', { name: 'Yakınımda' }).click();
    await expect(page.getByTestId('near-note')).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await showMap(page);
    await expect(page.getByTestId('map-missing')).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await page.getByRole('button', { name: 'Yüksek karşıtlık' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
    await expect(page.getByTestId('discovery-map')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    expect(await violations(page)).toEqual([]);
  });

  test('the not-found page and a mall page in English', async ({ page }) => {
    await page.goto('/boyle-bir-sayfa-yok/');
    await expect(page.getByTestId('not-found')).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await page.goto('/avm/212-outlet-bagcilar/');
    await page.getByTestId('lang-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    expect(await violations(page)).toEqual([]);
  });
});
