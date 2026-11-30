import { expect, test, type Page } from '@playwright/test';
import { openDemo, openPlace, searchFor } from './helpers';

/**
 * Things that only hold when the parts work together: the search index fed
 * with the screen's own labels, the stroller route through the screen, a
 * store that has no place on the map, a route to where one already is, and
 * emergency exits that are shown and never routed.
 */

interface PackPlace {
  id: string;
  kind: string;
  facility: string | null;
  name: { tr?: string; en?: string } | null;
  gate_label?: string | null;
  level: number | null;
  point: [number, number];
  nodes: number[];
}

async function places(page: Page): Promise<PackPlace[]> {
  return page.evaluate(async () => (await (await fetch('/packs/demo-avm.json')).json()).places);
}

const rows = (page: Page) => page.getByTestId('sheet-results').locator('.rows').first().locator('.row-title');
const allRowTitles = (page: Page) => page.getByTestId('sheet-results').locator('.row-title');

test.describe('search, as the screen builds it', () => {
  test('a category name the app shows can be typed back, in either language', async ({ page }) => {
    await openDemo(page);
    // The independent check found 17 English and 8 Turkish labels that found nothing; these were among them.
    // The first result must be a place the app itself labels with the words typed.
    const firstSub = page.getByTestId('sheet-results').locator('.row-sub').first();
    for (const query of ['Bebek ürünleri', 'Seyahat acentesi', 'Müzik aletleri', 'Kitabevi']) {
      await searchFor(page, query);
      await expect(firstSub, query).toContainText(query);
    }
    await page.getByTestId('lang-toggle').click();
    for (const query of ['Bookshop', "Women's clothing", 'Mobile phones', 'Pet shop', 'Travel agent', 'Musical instruments']) {
      await searchFor(page, query);
      await expect(firstSub, query).toContainText(query);
    }
  });

  test('a slip in a facility word is forgiven; a short word no longer finds unrelated places', async ({ page }) => {
    await openDemo(page);
    await searchFor(page, 'tuvalte');
    await expect(allRowTitles(page).first()).toContainText('WC');
    await searchFor(page, 'eczne');
    await expect(page.getByTestId('sheet-results')).not.toContainText('Sonuç bulunamadı');

    await searchFor(page, 'kapı');
    const titles = await allRowTitles(page).allTextContents();
    expect(titles.length).toBeGreaterThanOrEqual(4);
    for (const wrong of ['WC (Kadın)', 'Mescit (Kadın)', 'Kayıp Eşya', 'Yemek Katı', 'Usta Yapı Market']) {
      expect(titles, `"kapı" must not find ${wrong}`).not.toContain(wrong);
    }
    expect(titles.slice(0, 4).every((title) => title.startsWith('Kapı'))).toBe(true);

    await searchFor(page, 'park');
    expect((await allRowTitles(page).allTextContents())[0]).toMatch(/^P2 – [AB]$/);
    await expect(page.getByTestId('sheet-results')).not.toContainText('Şarküteri');
  });

  test('a store on a floor without a plan is found, marked as not on the map, and leads to its floor', async ({ page }) => {
    await openDemo(page);
    await searchFor(page, 'Teras Kafe Demo');
    const unplaced = page.getByTestId('unplaced-results');
    await expect(unplaced).toContainText('Teras Kafe Demo');
    await expect(unplaced).toContainText('Teras');
    await expect(unplaced).toContainText('T-01');
    await expect(unplaced).toContainText('Kat planı hazırlanıyor');
    await expect(page.getByTestId('sheet-results')).toContainText('Haritada henüz yeri yok');
    await expect(page.getByTestId('sheet-results')).not.toContainText('Sonuç bulunamadı');
    // By unit number too.
    await searchFor(page, 'T-02');
    await expect(page.getByTestId('unplaced-results')).toContainText('Gün Batımı Restoran');
    // Opening it shows the floor as a list, with the notice — there is nothing to put on a map.
    await page.getByTestId('unplaced-results').locator('.row').first().click();
    await expect(page.getByTestId('floor-list')).toBeVisible();
    await expect(page.getByTestId('floor-list')).toContainText('Kat planı hazırlanıyor');
    await expect(page.getByTestId('floor-list')).toContainText('Gün Batımı Restoran');
    await expect(page.getByTestId('place-details')).toHaveCount(0);
  });

  test('the food chip also lists the cafés that have no place on the map yet', async ({ page }) => {
    await openDemo(page);
    await page.getByRole('button', { name: 'Yemek', exact: true }).click();
    await expect(page.getByTestId('unplaced-results')).toContainText('Teras Kafe Demo');
    await page.getByRole('button', { name: 'WC', exact: true }).click();
    await expect(page.getByTestId('unplaced-results')).toHaveCount(0);
  });
});

test.describe('every kind of restroom the brief names', () => {
  test('the family restroom is found by its own words, listed by the WC chip, and can be routed to', async ({ page }) => {
    await openDemo(page);
    await searchFor(page, 'aile tuvaleti');
    await expect(allRowTitles(page).first()).toHaveText('Aile WC');
    await page.getByRole('button', { name: 'WC', exact: true }).click();
    const titles = await allRowTitles(page).allTextContents();
    for (const kind of ['WC (Erkek)', 'WC (Kadın)', 'Engelli WC', 'Aile WC']) expect(titles, kind).toContain(kind);
    await page.getByTestId('sheet-results').locator('.row', { hasText: 'Aile WC' }).click();
    await expect(page.getByTestId('place-details')).toContainText('Aile WC');
    await page.getByTestId('directions').click();
    await expect(page.getByTestId('route-steps').locator('li').last()).toContainText('Varış: Aile WC');
  });
});

test.describe('routes, through the screen', () => {
  test('the stroller option takes no stairs, no steps and no escalator, on any of five routes', async ({ page }) => {
    await openDemo(page);
    const all = await places(page);
    const id = (name: string) => all.find((p) => (p.gate_label ?? p.name?.tr) === name)!.id;
    // The pairs the independent check used, among them the two that went down stairs and over steps.
    const pairs: Array<[string, string]> = [
      ['Kapı 1', 'Sinema Demo'],
      ['Sinema Demo', 'P2 – A'],
      ['Kapı 4', 'Papatya Çiçekçi'],
      ['Metro Bağlantısı', 'Demo Spor Salonu'],
      ['Kapı 3', 'Demo Hipermarket'],
    ];
    for (const [from, to] of pairs) {
      await openDemo(page, `?from=${id(from)}&to=${id(to)}`);
      await page.getByRole('radio', { name: 'Bebek arabası' }).click();
      const steps = page.getByTestId('route-steps');
      await expect(steps.locator('li').last(), `${from} → ${to}`).toContainText('Varış');
      const text = (await steps.locator('li').allTextContents()).join('\n');
      expect(text, `${from} → ${to}`).not.toMatch(/Merdiven|Basamak|Yürüyen merdiven/i);
      expect(text, `${from} → ${to}`).toMatch(/Asansör|Rampa|Yürüyen Bant|ilerleyin/);
    }
  });

  test('the fastest route between the same two places may take stairs or an escalator; the options differ', async ({ page }) => {
    await openDemo(page);
    await openPlace(page, 'sinema');
    await page.getByTestId('directions').click();
    const steps = page.getByTestId('route-steps');
    const fastest = (await steps.locator('li').allTextContents()).join('\n');
    expect(fastest).toMatch(/Yürüyen Merdiven|Merdiven/);
    await page.getByRole('radio', { name: 'Basamaksız' }).click();
    await expect(steps).toContainText('Asansör');
    const stepFree = (await steps.locator('li').allTextContents()).join('\n');
    expect(stepFree).not.toMatch(/Merdiven|Basamak|Yürüyen Bant/);
  });

  test('instructions never tell anyone to turn back, and name the connector they take', async ({ page }) => {
    await openDemo(page);
    const all = await places(page);
    const id = (name: string) => all.find((p) => (p.gate_label ?? p.name?.tr) === name)!.id;
    // The pair for which the independent check was told "geri dönün" beside a kiosk.
    await openDemo(page, `?from=${id('Metro Bağlantısı')}&to=${id('Demo Spor Salonu')}`);
    const steps = page.getByTestId('route-steps');
    await expect(steps.locator('li').last()).toContainText('Varış');
    const text = (await steps.locator('li').allTextContents()).join('\n');
    expect(text).not.toContain('geri dönün');
    expect(text).toContain('Panoramik Asansör');
    expect(text).not.toMatch(/(^|\D)[12] m ilerleyin/);
  });

  test('a route from a place to itself says "you are already here", with no time and no options', async ({ page }) => {
    await openDemo(page);
    const all = await places(page);
    const gate = all.find((p) => p.gate_label === 'Kapı 2')!;
    await openDemo(page, `?from=${gate.id}&to=${gate.id}`);
    await expect(page.getByTestId('already-there')).toContainText('Zaten buradasınız');
    await expect(page.getByTestId('already-there')).toContainText('Kapı 2');
    await expect(page.getByTestId('route-summary')).toHaveCount(0);
    await expect(page.getByRole('radiogroup')).toHaveCount(0);
    await expect(page.getByTestId('no-route')).toHaveCount(0);
  });

  test('English keeps the mall\'s own floor and gate names in the instructions', async ({ page }) => {
    await openDemo(page);
    await page.getByTestId('lang-toggle').click();
    await openPlace(page, 'cinema');
    await page.getByTestId('directions').click();
    const steps = page.getByTestId('route-steps');
    await expect(steps.locator('li').first()).toContainText('Kapı 1');
    await expect(steps).toContainText('2. Kat');
    await expect(steps).not.toContainText('Gate 1');
    await expect(steps).not.toContainText('2nd floor');
  });
});

test.describe('emergency exits the mall publishes: shown, never routed', () => {
  test('they are listed on their floor, marked for emergencies only', async ({ page }) => {
    await openDemo(page, '?level=1');
    await page.getByRole('button', { name: 'Liste görünümü' }).click();
    const list = page.getByTestId('floor-list');
    const row = list.locator('.row', { hasText: 'Acil Çıkış' });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('Yalnızca acil durumda');
    // The ground floor has none (its west end is Kapı 3, an ordinary gate).
    await openDemo(page, '?level=0');
    await page.getByRole('button', { name: 'Liste görünümü' }).click();
    await expect(page.getByTestId('floor-list').locator('.row', { hasText: 'Acil Çıkış' })).toHaveCount(0);
  });

  test('its details say what it is and where the mall publishes it, and offer no directions', async ({ page }) => {
    await openDemo(page, '?level=1');
    await page.getByRole('button', { name: 'Liste görünümü' }).click();
    await page.getByTestId('floor-list').locator('.row', { hasText: 'Acil Çıkış' }).click();
    const details = page.getByTestId('place-details');
    await expect(details).toContainText('Acil Çıkış');
    await expect(page.getByTestId('emergency-exit-note')).toContainText('yalnızca acil durumda');
    await expect(page.getByTestId('emergency-exit-note')).toContainText('hiçbir rota buradan geçmez');
    await expect(page.getByTestId('published-in')).toContainText('tahliye planı');
    await expect(page.getByTestId('prov-sample')).toBeVisible();
    await expect(page.getByTestId('directions')).toHaveCount(0);
    await expect(page.getByTestId('start-here')).toHaveCount(0);
    await expect(page.getByTestId('qr-link')).toHaveCount(0);
  });

  test('the Exits chip does not list them; searching for them by name does', async ({ page }) => {
    await openDemo(page);
    await page.getByRole('button', { name: 'Çıkışlar', exact: true }).click();
    const chipTitles = await allRowTitles(page).allTextContents();
    expect(chipTitles.length).toBeGreaterThanOrEqual(5);
    expect(chipTitles.filter((title) => title.includes('Acil'))).toEqual([]);

    await searchFor(page, 'acil çıkış');
    const found = page.getByTestId('sheet-results').locator('.row', { hasText: 'Acil Çıkış' });
    await expect(found).toHaveCount(2);
    await expect(found.first()).toContainText('Yalnızca acil durumda');
    // "çıkış" alone lists every real gate before any emergency exit.
    await searchFor(page, 'çıkış');
    const titles = await allRowTitles(page).allTextContents();
    const firstEmergency = titles.findIndex((title) => title.includes('Acil'));
    const lastGate = Math.max(...titles.map((title, index) => (/^Kapı \d|Metro Bağlantısı/.test(title) ? index : -1)));
    expect(lastGate).toBeGreaterThanOrEqual(3);
    if (firstEmergency !== -1) expect(firstEmergency).toBeGreaterThan(lastGate);
  });

  test('a link cannot make one the destination or the start of a route', async ({ page }) => {
    await openDemo(page);
    const all = await places(page);
    const exit = all.find((p) => p.facility === 'emergency_exit')!;
    const gate = all.find((p) => p.gate_label === 'Kapı 1')!;
    expect(exit.nodes).toEqual([]);

    await openDemo(page, `?from=${gate.id}&to=${exit.id}`);
    await expect(page.getByTestId('link-problems')).toContainText('yol tarifi verilemez');
    await expect(page.getByTestId('route-panel')).toHaveCount(0);
    await expect(page.getByTestId('place-details')).toContainText('Acil Çıkış');

    await openDemo(page, `?from=${exit.id}`);
    await expect(page.getByTestId('link-problems')).toContainText('başlangıç ayarlanmadı');
    await expect(page.getByTestId('start-bar')).toHaveCount(0);
  });

  test('the map draws it with its own pictogram, and the legend explains it', async ({ page }) => {
    await openDemo(page, '?level=2');
    const exit = (await places(page)).find((p) => p.facility === 'emergency_exit' && p.level === 2)!;
    // Look at the exit itself: whether a mark survives label collisions at the opening view depends on fonts and screen size.
    await page.evaluate((point) => {
      (window as unknown as { __avmMap: { jumpTo: (o: unknown) => void } }).__avmMap.jumpTo({ center: point, zoom: 19.5, pitch: 0 });
    }, exit.point);
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const map = (window as unknown as { __avmMap: { queryRenderedFeatures: () => Array<{ properties: Record<string, unknown> }> } }).__avmMap;
            return map.queryRenderedFeatures().filter((f) => String(f.properties.icon ?? '').includes('emergency_exit')).length;
          }),
        { timeout: 15_000 },
      )
      .toBeGreaterThanOrEqual(1);
    await page.getByRole('button', { name: 'Gösterim' }).click();
    await expect(page.getByTestId('legend-emergency-exit')).toContainText('rotalarda hiç kullanılmaz');
  });
});
