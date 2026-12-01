import { expect, test, type Page } from '@playwright/test';
import { openDemo, openPlace, searchFor } from './helpers';

/**
 * One test (or more) for every defect the independent check of the prototype
 * found on the indoor map screen. The numbers in the titles (D4, D7 …) are
 * the check's own. Each of these fails on the build the check was run on.
 *
 * What is left to other tests on purpose: exact search result lists, exact
 * instruction sentences and the stroller route itself — they depend on the
 * core package (search, routing, instructions).
 */

type LonLat = [number, number];
interface PackPlace {
  id: string;
  kind: string;
  facility: string | null;
  name: { tr?: string; en?: string } | null;
  gate_label?: string | null;
  level: number | null;
  point: LonLat;
  kiosk_id: string | null;
  nodes: number[];
}
interface Pack {
  venue: { center: LonLat; bearing: number };
  places: PackPlace[];
  network: { nodes: Array<{ id: number; level: number; lon: number; lat: number; kind: string; x: number; y: number }> };
}

async function pack(page: Page): Promise<Pack> {
  return page.evaluate(async () => (await fetch('/packs/demo-avm.json')).json());
}

function named(data: Pack, name: string): PackPlace {
  const place = data.places.find((p) => p.gate_label === name || p.name?.tr === name);
  if (!place) throw new Error(`no place named ${name}`);
  return place;
}

/** Whatever the test needs from the live map (`window.__avmMap`). */
async function map<T>(page: Page, body: string, arg?: unknown): Promise<T> {
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  return page.evaluate(new Function('arg', `const map = window.__avmMap; ${body}`) as (arg: unknown) => T, arg);
}

async function settled(page: Page) {
  await page.waitForFunction(() => {
    const m = (window as unknown as { __avmMap: { isMoving(): boolean; loaded(): boolean } }).__avmMap;
    return !m.isMoving() && m.loaded();
  });
  await page.waitForTimeout(150);
}

/** Put a point in the middle of the map, close enough to tell a shop from the corridor beside it. */
async function centreOn(page: Page, point: LonLat, zoom = 19.5) {
  await map(page, 'map.jumpTo({ center: arg.point, zoom: arg.zoom, pitch: 0 });', { point, zoom });
  await settled(page);
}

/** A tap (a click) on the map at a lon/lat. */
async function tapMapAt(page: Page, point: LonLat) {
  const box = (await page.getByTestId('indoor-map').boundingBox())!;
  const [x, y] = await map<[number, number]>(page, 'const p = map.project(arg); return [p.x, p.y];', point);
  await page.mouse.click(box.x + x, box.y + y);
}

async function openRoute(page: Page, destination = 'sinema') {
  await openPlace(page, destination);
  await page.getByTestId('directions').click();
  await expect(page.getByTestId('route-steps')).toBeVisible();
}

async function startPicking(page: Page) {
  await page.locator('#route-from').selectOption('__pick');
  await expect(page.getByTestId('pick-bar')).toBeVisible();
  await settled(page);
}

const activeInside = (page: Page, selector: string) =>
  page.evaluate((sel) => Boolean(document.activeElement && document.activeElement.closest(sel)), selector);

test.describe('independent check: the panel on small and short screens (D4, D14, D18)', () => {
  for (const [width, height] of [[640, 400], [844, 390], [320, 568], [390, 844]] as const) {
    test(`D4: a route's steps can be read at ${width}×${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openDemo(page);
      await openRoute(page);
      const sheet = page.getByTestId('sheet-route');
      await expect(sheet).toBeInViewport();
      const box = (await sheet.boundingBox())!;
      // The panel is a panel, not a strip (it was 25 to 70 px high at three of these sizes) …
      expect(box.height).toBeGreaterThanOrEqual(180);
      // … and that much of it is on screen without the visitor doing anything.
      expect(Math.min(box.y + box.height, height) - Math.max(box.y, 0)).toBeGreaterThanOrEqual(150);
      const steps = page.getByTestId('route-steps').locator('li');
      expect(await steps.count()).toBeGreaterThan(3);
      for (const step of [steps.first(), steps.nth(2), steps.last()]) {
        await step.scrollIntoViewIfNeeded();
        // 0.97, not 1: the page scrolls by whole pixels and a step may end on half of one.
        await expect(step).toBeInViewport({ ratio: 0.97 });
      }
      // With the last step in view, more than one step fits under the previous / next bar.
      const room = await page.evaluate(() => {
        const panel = document.querySelector('[data-testid="sheet-route"]')!.getBoundingClientRect();
        const bar = document.querySelector('[data-testid="step-nav"]')!.getBoundingClientRect();
        return Math.min(panel.bottom, window.innerHeight) - Math.max(bar.bottom, 0);
      });
      expect(room).toBeGreaterThanOrEqual(100);
      // No sideways scrolling of the page at any of these sizes.
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  test('D4: search results open under the search field and are not a strip either', async ({ page }) => {
    for (const [width, height] of [[320, 568], [390, 844]] as const) {
      await page.setViewportSize({ width, height });
      await openDemo(page);
      await searchFor(page, 'wc');
      const sheet = page.getByTestId('sheet-results');
      const box = (await sheet.boundingBox())!;
      const search = (await page.locator('#place-search').boundingBox())!;
      expect(box.y).toBeGreaterThan(search.y);
      expect(Math.min(box.y + box.height, height) - box.y).toBeGreaterThanOrEqual(150);
      await expect(sheet.locator('.row').first()).toBeInViewport({ ratio: 0.99 });
    }
  });

  test('D14a: with a panel open on a phone, every floor is in reach without scrolling a hidden strip', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openDemo(page);
    await openRoute(page);
    const floors = page.getByRole('navigation', { name: 'Katlar' });
    expect(await floors.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    expect(await floors.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    const buttons = floors.getByRole('button');
    await expect(buttons).toHaveCount(6);
    for (let i = 0; i < 6; i++) await expect(buttons.nth(i)).toBeInViewport({ ratio: 1 });
    // and they work from there
    await floors.getByRole('button', { name: '-2 Otopark', exact: true }).click();
    await expect(page.getByTestId('floor-name')).toHaveText('-2 Otopark');
  });

  test('D14b: previous / next stay in view together with the step they lead to', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openDemo(page);
    await openRoute(page);
    const next = page.getByRole('button', { name: 'Sonraki', exact: true });
    const previous = page.getByRole('button', { name: 'Önceki', exact: true });
    const total = await page.getByTestId('route-steps').locator('li').count();
    for (let i = 1; i < total; i++) {
      await next.click();
      await expect(page.getByTestId('step-nav')).toContainText(`Adım ${i + 1} / ${total}`);
      await expect(next).toBeInViewport({ ratio: 1 });
      await expect(previous).toBeInViewport({ ratio: 1 });
      // 0.97, not 1: the panel scrolls by whole pixels and a step may end on half of one.
      await expect(page.locator('.step[aria-current="step"]')).toBeInViewport({ ratio: 0.97 });
      // the current step is not hidden under the bar that holds the buttons
      const clear = await page.evaluate(() => {
        const bar = document.querySelector('[data-testid="step-nav"]')!.getBoundingClientRect();
        const step = document.querySelector('.step[aria-current="step"]')!.getBoundingClientRect();
        return step.top - bar.bottom;
      });
      expect(clear).toBeGreaterThanOrEqual(-1);
    }
    await expect(next).toBeDisabled();
  });

  test('D18: no sideways scrolling on narrow phones, with a query typed or a route open', async ({ page }) => {
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    for (const width of [320, 344, 360]) {
      await page.setViewportSize({ width, height: 700 });
      await openDemo(page);
      expect(await overflow()).toBeLessThanOrEqual(0);
      await page.locator('#place-search').fill('k');
      await expect(page.getByTestId('sheet-results')).toBeVisible();
      expect(await overflow()).toBeLessThanOrEqual(0);
      await page.locator('#place-search').fill('');
      await openRoute(page);
      expect(await overflow()).toBeLessThanOrEqual(0);
      await page.getByRole('button', { name: 'Rotayı kapat' }).click();
      await page.getByRole('button', { name: 'Gösterim' }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      expect(await overflow()).toBeLessThanOrEqual(0);
    }
  });

  test('D18: no sideways scrolling with text enlarged to 150 % and 200 %; the language button stays in reach', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const size of ['150%', '200%']) {
      await openDemo(page);
      await page.evaluate((s) => { document.documentElement.style.fontSize = s; }, size);
      await page.waitForTimeout(300);
      const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(await overflow()).toBeLessThanOrEqual(0);
      const toggle = (await page.getByTestId('lang-toggle').boundingBox())!;
      expect(toggle.x).toBeGreaterThanOrEqual(0);
      expect(toggle.x + toggle.width).toBeLessThanOrEqual(390);
      await page.locator('#place-search').fill('k');
      await expect(page.getByTestId('sheet-results')).toBeVisible();
      expect(await overflow()).toBeLessThanOrEqual(0);
      await page.locator('#place-search').fill('');
      await openRoute(page);
      expect(await overflow()).toBeLessThanOrEqual(0);
      // the button still works at that size
      await page.getByTestId('lang-toggle').scrollIntoViewIfNeeded();
      await page.getByTestId('lang-toggle').click();
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await page.getByTestId('lang-toggle').click();
      await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
    }
  });

  test('the quick chips show that more of them lie off the screen', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await openDemo(page);
    const cell = page.locator('.chips-cell');
    await expect(cell).toHaveAttribute('data-more-end', 'true');
    await expect(cell).not.toHaveAttribute('data-more-start', 'true');
    await page.locator('.chips').evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
    await expect(cell).toHaveAttribute('data-more-start', 'true');
    await expect(cell).not.toHaveAttribute('data-more-end', 'true');
  });
});

test.describe('independent check: place details (D5, D9 link, D22)', () => {
  test('D5: phone and website are shown when the data has them, and as unknown when it does not', async ({ page }) => {
    // The sample venue has no contact details, and none are invented for it:
    // the test adds a made-up pair to the pack on its way to the browser.
    await page.route('**/packs/demo-avm.json', async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      const shop = data.places.find((p: PackPlace) => p.name?.tr === 'Kahve Limanı');
      shop.phone = '+90 000 000 00 00';
      shop.website = 'https://www.kahve-limani.example/menu';
      await route.fulfill({ response, json: data });
    });
    await openDemo(page);
    await openPlace(page, 'kahve limani');
    const phone = page.getByTestId('place-phone').getByRole('link');
    await expect(phone).toHaveText('+90 000 000 00 00');
    await expect(phone).toHaveAttribute('href', 'tel:+900000000000');
    const site = page.getByTestId('place-website').getByRole('link');
    await expect(site).toHaveText('kahve-limani.example');
    await expect(site).toHaveAttribute('href', 'https://www.kahve-limani.example/menu');
    await expect(site).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(site).toHaveAttribute('target', '_blank');

    await page.getByTestId('place-details').getByRole('button', { name: 'Kapat' }).click();
    await openPlace(page, 'papatya');
    await expect(page.getByTestId('place-details')).toContainText('Papatya Çiçekçi');
    await expect(page.getByTestId('place-phone')).toHaveText('Bilinmiyor');
    await expect(page.getByTestId('place-website')).toHaveText('Bilinmiyor');
    await expect(page.getByTestId('place-hours')).toHaveText('Her gün 10:00–22:00');
  });

  test('D5: a facility that keeps hours says "unknown" when the data has none; a toilet has no hours row', async ({ page }) => {
    await openDemo(page);
    await openPlace(page, 'danışma');
    await expect(page.getByTestId('place-details')).toContainText('Danışma');
    await expect(page.getByTestId('place-hours')).toHaveText('Bilinmiyor');
    await expect(page.getByTestId('place-phone')).toHaveCount(0);
    await page.getByTestId('place-details').getByRole('button', { name: 'Kapat' }).click();
    await page.locator('#place-search').fill('');
    await page.getByRole('button', { name: 'WC', exact: true }).click();
    await page.getByTestId('sheet-results').locator('.row').first().click();
    await expect(page.getByTestId('place-details')).toBeVisible();
    await expect(page.getByTestId('place-hours')).toHaveCount(0);
    // a gate has hours in the sample data and shows them
    await page.getByTestId('place-details').getByRole('button', { name: 'Kapat' }).click();
    await page.getByRole('button', { name: 'Çıkışlar' }).click();
    await page.getByTestId('sheet-results').getByRole('button', { name: /Kapı 3/ }).click();
    await expect(page.getByTestId('place-hours')).toContainText('08:00');
  });

  test('D9: the link a QR code would carry is shown for a place, and it opens with that start', async ({ page }) => {
    await openDemo(page);
    await openPlace(page, 'kahve limani');
    const section = page.getByTestId('qr-link');
    await section.getByRole('button', { name: /QR ile başla/ }).click();
    await expect(section).toContainText('QR kodlar bu bağlantıyı açar');
    const link = await section.locator('input').inputValue();
    expect(link).toMatch(/\/avm\/demo-avm\/\?from=[0-9a-f-]{36}$/);
    await page.goto(link);
    await expect(page.getByTestId('indoor-map')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    await expect(page.getByTestId('start-bar')).toContainText('Başlangıç: Kahve Limanı · Zemin Kat');
  });

  test('D22: namesakes on a floor can be told apart in the list and in the results', async ({ page }) => {
    await openDemo(page);
    await page.getByRole('button', { name: 'Liste görünümü' }).click();
    const floors = page.getByRole('navigation', { name: 'Katlar' });
    for (const floor of ['-2 Otopark', 'AZ — Alt Zemin', 'Z — Zemin Kat', '1. Kat', '2. Kat']) {
      await floors.getByRole('button', { name: floor, exact: true }).click();
      const rows = await page.getByTestId('floor-list').locator('button.row').evaluateAll((els) =>
        els.map((el) => [el.querySelector('.row-title')!.textContent, el.querySelector('.row-sub')!.textContent] as [string, string]),
      );
      expect(rows.length).toBeGreaterThan(5);
      const seen = new Set(rows.map(([title, sub]) => `${title} | ${sub}`));
      expect(seen.size, `rows on ${floor} that read the same`).toBe(rows.length);
    }
    // the two ATMs of the ground floor, which share their nearest gate, get different landmarks
    await floors.getByRole('button', { name: 'Z — Zemin Kat', exact: true }).click();
    const atms = await page.getByTestId('floor-list').locator('button.row', { hasText: 'ATM' }).locator('.row-sub').allTextContents();
    expect(atms).toHaveLength(2);
    for (const sub of atms) expect(sub).toMatch(/ yakınında$/);
    expect(atms[0]).not.toBe(atms[1]);
    // the same detail in search results and in the place's own panel
    await page.getByRole('button', { name: 'ATM', exact: true }).click();
    const first = page.getByTestId('sheet-results').locator('.row').first();
    await expect(first.locator('.row-sub')).toContainText('yakınında');
    await first.click();
    await expect(page.getByTestId('place-near')).not.toBeEmpty();
  });

  test('D22: one clear button and one focus ring in the search field', async ({ page }) => {
    await openDemo(page);
    await page.locator('#place-search').fill('kahve');
    // The browser's own "x" of a search field cannot be measured from a page
    // (it is not in the document), so the test looks for the rule that hides
    // it and checks that the rule applies to this field.
    const styles = await page.evaluate(() => {
      const input = document.querySelector<HTMLInputElement>('#place-search')!;
      const pseudo = '::-webkit-search-cancel-button';
      let hidden = false;
      for (const sheet of [...document.styleSheets]) {
        for (const rule of [...sheet.cssRules]) {
          if (!(rule instanceof CSSStyleRule) || !rule.selectorText.includes(pseudo)) continue;
          if (rule.style.display === 'none' && input.matches(rule.selectorText.replace(pseudo, ''))) hidden = true;
        }
      }
      return { nativeClearHidden: hidden, buttons: input.closest('form')!.querySelectorAll('button').length };
    });
    expect(styles.nativeClearHidden).toBe(true);
    expect(styles.buttons).toBe(1);
    // keyboard focus on the field: the ring is around the whole field, and only there
    await page.locator('#place-search').fill('');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('#place-search')).toBeFocused();
    const rings = await page.evaluate(() => {
      const input = document.querySelector<HTMLInputElement>('#place-search')!;
      return { input: getComputedStyle(input).boxShadow, field: getComputedStyle(input.closest('form')!).boxShadow };
    });
    expect(rings.input).toBe('none');
    expect(rings.field).not.toBe('none');
    // focus on the clear button: its own ring, none around the field
    await page.locator('#place-search').fill('kahve');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Aramayı temizle' })).toBeFocused();
    const onButton = await page.evaluate(() => {
      const form = document.querySelector('#place-search')!.closest('form')!;
      return { field: getComputedStyle(form).boxShadow, button: getComputedStyle(document.activeElement!).boxShadow };
    });
    expect(onButton.field).toBe('none');
    expect(onButton.button).not.toBe('none');
  });

  test('D22: the notice of a floor without a plan does not point "below" in map view', async ({ page }) => {
    await openDemo(page);
    await page.getByRole('button', { name: 'T — Teras — Kat planı hazırlanıyor' }).click();
    const notice = page.getByTestId('plan-missing');
    await expect(notice).toContainText('liste görünümünde');
    await expect(notice).not.toContainText('Aşağıda');
    // nothing lies over the notice: its button can be clicked
    await notice.getByRole('button', { name: 'Liste görünümü' }).click();
    await expect(page.getByTestId('floor-list')).toContainText('Aşağıda mağaza rehberindeki kayıtlar');
    await expect(page.getByTestId('floor-list')).toContainText('Teras Kafe Demo');
  });
});

test.describe('independent check: keyboard (D7, D10d)', () => {
  test('D7a: keyboard focus on the map is visible and not cut off', async ({ page }) => {
    await openDemo(page);
    const canvas = page.locator('.indoor-map canvas');
    const before = await page.getByTestId('indoor-map').screenshot();
    await page.locator('#place-search').focus();
    for (let i = 0; i < 40 && !(await canvas.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
    await expect(canvas).toBeFocused();
    const ring = await canvas.evaluate((el) => {
      const style = getComputedStyle(el);
      return { style: style.outlineStyle, width: parseFloat(style.outlineWidth), offset: parseFloat(style.outlineOffset), visible: el.matches(':focus-visible') };
    });
    expect(ring.visible).toBe(true);
    expect(ring.style).toBe('solid');
    expect(ring.width).toBeGreaterThanOrEqual(3);
    // drawn inside the canvas, where the map's frame cannot clip it
    expect(ring.offset).toBeLessThanOrEqual(-ring.width);
    const after = await page.getByTestId('indoor-map').screenshot();
    expect(Buffer.compare(before, after)).not.toBe(0);
  });

  test('D7a: the focus rings of chips and floor buttons fit inside their strips', async ({ page }) => {
    await openDemo(page);
    const room = await page.evaluate(() => {
      const inside = (child: Element, parent: Element) => {
        const c = child.getBoundingClientRect();
        const p = parent.getBoundingClientRect();
        return Math.min(c.left - p.left, c.top - p.top, p.right - c.right, p.bottom - c.bottom);
      };
      const chips = document.querySelector('.chips')!;
      const floors = document.querySelector('.floors')!;
      return {
        chip: inside(chips.querySelector('.chip')!, chips),
        floor: Math.min(...[...floors.querySelectorAll('.floor-button')].map((b) => inside(b, floors))),
        floorsClip: getComputedStyle(floors).overflowY,
      };
    });
    // the ring is 6 px wide
    expect(room.chip).toBeGreaterThanOrEqual(6);
    if (room.floorsClip !== 'visible') expect(room.floor).toBeGreaterThanOrEqual(6);
  });

  test('D7b: after typing, the results come next in the Tab order, and "Yol tarifi al" soon after', async ({ page }) => {
    await openDemo(page);
    await page.locator('#place-search').focus();
    await page.keyboard.type('sinema');
    await expect(page.getByTestId('sheet-results')).toBeVisible();
    // field → clear button → close button of the results → first result
    let presses = 0;
    while (presses < 4 && !(await page.evaluate(() => document.activeElement?.classList.contains('row')))) {
      await page.keyboard.press('Tab');
      presses++;
    }
    expect(presses).toBeLessThanOrEqual(3);
    expect(await activeInside(page, '[data-testid="sheet-results"]')).toBe(true);
    await expect(page.locator(':focus .row-title')).toHaveText('Sinema Demo');
    // Enter on the row opens the place; its panel takes the focus …
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('place-details')).toBeVisible();
    await expect(page.getByTestId('place-details').getByRole('heading', { level: 2 })).toBeFocused();
    // … and "Yol tarifi al" is two presses away (25 before).
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('directions')).toBeFocused();
  });

  test('D7b, D10d: Enter in the search field opens exactly the first row shown and moves the focus to it', async ({ page }) => {
    await openDemo(page);
    await expect(page.getByTestId('floor-name')).toHaveText('Zemin Kat');
    for (const query of ['ışık', 'wc', 'kahve']) {
      await page.locator('#place-search').fill(query);
      await expect(page.getByTestId('sheet-results')).toBeVisible();
      const first = page.getByTestId('sheet-results').locator('.row').first();
      const title = await first.locator('.row-title').textContent();
      const id = await first.getAttribute('data-place-row');
      await page.locator('#place-search').press('Enter');
      const details = page.getByTestId('place-details');
      await expect(details.getByRole('heading', { level: 2 })).toHaveText(title!);
      await expect(details.getByRole('heading', { level: 2 })).toBeFocused();
      // the very same place, not a namesake: closing it puts the focus back on its row
      await details.getByRole('button', { name: 'Kapat' }).click();
      await expect(page.locator(`[data-place-row="${id}"]`)).toBeFocused();
      await page.locator('#place-search').fill('');
    }
  });

  test('D7c: focus does not fall to the page when a route starts or closes', async ({ page }) => {
    await openDemo(page);
    await openPlace(page, 'sinema');
    await page.getByTestId('directions').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('route-panel')).toBeVisible();
    await expect(page.getByTestId('route-panel').getByRole('heading', { level: 2 })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Rotayı kapat' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('place-details')).toBeVisible();
    // back on the button that had opened the route
    await expect(page.getByTestId('directions')).toBeFocused();
    // closing the place returns to its row in the results; closing those, to the map
    const cinema = named(await pack(page), 'Sinema Demo');
    await page.getByTestId('place-details').getByRole('button', { name: 'Kapat' }).click();
    await expect(page.locator(`[data-place-row="${cinema.id}"]`)).toBeFocused();
    await page.getByTestId('sheet-results').getByRole('button', { name: 'Kapat' }).click();
    await expect(page.getByTestId('sheet-results')).toHaveCount(0);
    expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
  });

  test('D7d: Escape closes, in order, pick mode, the route, the place and the results', async ({ page }) => {
    await openDemo(page);
    await openRoute(page);
    await startPicking(page);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('pick-bar')).toHaveCount(0);
    await expect(page.getByTestId('route-panel')).toBeVisible();
    // from a step, from the map, from a button: Escape works wherever the focus is
    await page.getByTestId('route-steps').locator('.step').first().focus();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('route-panel')).toHaveCount(0);
    await expect(page.getByTestId('place-details')).toBeVisible();
    await page.locator('.indoor-map canvas').focus();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('place-details')).toHaveCount(0);
    await expect(page.getByTestId('sheet-results')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('sheet-results')).toHaveCount(0);
    await expect(page.locator('#place-search')).toHaveValue('');
    // and nothing else happens on a further press
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('indoor-map')).toBeVisible();
  });

  test('D7e: a dialog holds the focus, shows the sample label and gives the focus back', async ({ page }) => {
    await openDemo(page);
    for (const name of ['Gösterim', 'Arabam nerede?', 'Sorun bildir']) {
      const opener = page.locator('.tools').getByRole('button', { name });
      await opener.focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      expect(await dialog.evaluate((el) => el.matches('dialog:modal'))).toBe(true);
      await expect(dialog.getByTestId('dialog-sample-tag')).toHaveText('Örnek veri');
      expect(await activeInside(page, 'dialog')).toBe(true);
      // Tab goes round inside the dialog; the page behind is out of reach.
      for (let i = 0; i < 14; i++) {
        await page.keyboard.press('Tab');
        expect(await page.evaluate(() => {
          const active = document.activeElement;
          return !active || active === document.body || Boolean(active.closest('dialog'));
        })).toBe(true);
      }
      for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+Tab');
      expect(await page.evaluate(() => !document.activeElement || document.activeElement === document.body || Boolean(document.activeElement.closest('dialog')))).toBe(true);
      // the page behind cannot be clicked either
      expect(await page.evaluate(() => {
        const field = document.querySelector('#place-search')!.getBoundingClientRect();
        const hit = document.elementFromPoint(field.left + 5, field.top + 5);
        return Boolean(hit && hit.closest('dialog'));
      })).toBe(true);
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(opener).toBeFocused();
    }
  });

  test('D7f, D3: the route options are a radio group that the arrow keys work, each with a line that says what it uses', async ({ page }) => {
    await openDemo(page);
    await openRoute(page);
    const group = page.getByRole('radiogroup', { name: 'Rota seçeneği' });
    await expect(group.getByRole('radio')).toHaveCount(3);
    await expect(group.getByRole('radio').nth(2)).toHaveText('Bebek arabası');
    const hint = page.getByTestId('profile-hint');
    await expect(hint).toHaveText('Merdiven, yürüyen merdiven ve asansör kullanılabilir.');
    // one tab stop: the checked option
    expect(await group.getByRole('radio').evaluateAll((els) => els.map((el) => (el as HTMLElement).tabIndex))).toEqual([0, -1, -1]);
    await group.getByRole('radio', { name: 'En hızlı' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(group.getByRole('radio', { name: 'Basamaksız' })).toBeFocused();
    await expect(group.getByRole('radio', { name: 'Basamaksız' })).toBeChecked();
    await expect(hint).toHaveText('Yalnızca asansör ve rampa; basamak yok.');
    await page.keyboard.press('ArrowDown');
    await expect(group.getByRole('radio', { name: 'Bebek arabası' })).toBeChecked();
    await expect(hint).toHaveText('Yürüyen merdiven ve merdiven yok; asansör, rampa ve yürüyen bant kullanılır.');
    await page.keyboard.press('ArrowRight');
    await expect(group.getByRole('radio', { name: 'En hızlı' })).toBeChecked();
    await page.keyboard.press('ArrowLeft');
    await expect(group.getByRole('radio', { name: 'Bebek arabası' })).toBeFocused();
    await page.keyboard.press('Home');
    await expect(group.getByRole('radio', { name: 'En hızlı' })).toBeChecked();
    expect(await group.getByRole('radio').evaluateAll((els) => els.map((el) => (el as HTMLElement).tabIndex))).toEqual([0, -1, -1]);
    // in English
    await page.getByTestId('lang-toggle').click();
    await expect(page.getByRole('radiogroup', { name: 'Route option' }).getByRole('radio').nth(2)).toHaveText('Stroller');
    await page.getByRole('radio', { name: 'Stroller' }).click();
    await expect(page.getByTestId('profile-hint')).toHaveText('No escalators or stairs; uses lifts, ramps and travelators.');
  });
});

test.describe('independent check: the starting point (D8, D9)', () => {
  test('D8a, D8b: the prompt for a tap is not over the map, and picking can be cancelled', async ({ page }) => {
    await openDemo(page);
    await openRoute(page);
    await startPicking(page);
    const bar = page.getByTestId('pick-bar');
    await expect(bar).toContainText('haritada bir koridora ya da bir mağazaya dokunun');
    // the prompt belongs to the route panel; nothing of it is inside the map area
    expect(await bar.evaluate((el) => Boolean(el.closest('.sheet')) && !el.closest('.stage-map'))).toBe(true);
    expect(await page.locator('.stage-map').getByText('haritada bir koridora').count()).toBe(0);
    await expect(page.getByTestId('indoor-map')).toHaveAttribute('data-picking', 'true');
    await expect(page.locator('#route-from')).toHaveValue('__pick');
    // a visible button cancels …
    await page.getByTestId('pick-cancel').click();
    await expect(bar).toHaveCount(0);
    await expect(page.getByTestId('indoor-map')).not.toHaveAttribute('data-picking', 'true');
    await expect(page.locator('#route-from')).not.toHaveValue('__pick');
    // … and so does choosing a start from the list
    await startPicking(page);
    const gate2 = named(await pack(page), 'Kapı 2');
    await page.locator('#route-from').selectOption(gate2.id);
    await expect(bar).toHaveCount(0);
    await expect(page.getByTestId('route-steps').locator('li').first()).toContainText('Kapı 2');
    // a tap on the map now is an ordinary tap: the start stays Kapı 2
    const data = await pack(page);
    const shop = named(data, 'Büyük Mağaza Demo');
    await page.getByRole('navigation', { name: 'Katlar' }).getByRole('button', { name: 'Z — Zemin Kat', exact: true }).click();
    await centreOn(page, shop.point);
    await tapMapAt(page, shop.point);
    await expect(page.locator('#route-from')).toHaveValue(gate2.id);
  });

  test('D8a: on a phone the prompt covers none of the map', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openDemo(page);
    await openRoute(page);
    await startPicking(page);
    const overlap = await page.evaluate(() => {
      const a = document.querySelector('[data-testid="pick-bar"]')!.getBoundingClientRect();
      const b = document.querySelector('[data-testid="indoor-map"]')!.getBoundingClientRect();
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      return w > 0 && h > 0 ? w * h : 0;
    });
    expect(overlap).toBe(0);
    await expect(page.getByTestId('pick-bar')).toBeInViewport();
  });

  test('D8c: a tap inside a shop starts at that shop; a tap in a corridor starts at that point', async ({ page }) => {
    await openDemo(page);
    const data = await pack(page);
    const shop = named(data, 'Büyük Mağaza Demo');
    await openRoute(page);
    await startPicking(page);
    await page.getByRole('navigation', { name: 'Katlar' }).getByRole('button', { name: 'Z — Zemin Kat', exact: true }).click();
    await centreOn(page, shop.point);
    await tapMapAt(page, shop.point);
    await expect(page.getByTestId('pick-bar')).toHaveCount(0);
    await expect(page.locator('#route-from')).toHaveValue(shop.id);
    await expect(page.locator('#route-from option:checked')).toHaveText('Büyük Mağaza Demo · Zemin Kat');
    await expect(page.getByTestId('route-steps').locator('li').first()).toContainText('Büyük Mağaza Demo');

    // a corridor: a node of the walking network in the middle of the ground floor
    const mid = data.network.nodes
      .filter((n) => n.level === 0 && n.kind === 'walk')
      .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0]!;
    await startPicking(page);
    await page.getByRole('navigation', { name: 'Katlar' }).getByRole('button', { name: 'Z — Zemin Kat', exact: true }).click();
    await centreOn(page, [mid.lon, mid.lat], 20);
    await tapMapAt(page, [mid.lon, mid.lat]);
    await expect(page.getByTestId('pick-bar')).toHaveCount(0);
    await expect(page.locator('#route-from')).toHaveValue('__point');
    await expect(page.locator('#route-from option:checked')).toHaveText('Haritada seçilen nokta · Zemin Kat');
    await expect(page.getByTestId('route-summary')).toContainText('dk');
  });

  test('D8d: a tap outside the building is refused, and says so', async ({ page }) => {
    await openDemo(page);
    const data = await pack(page);
    await openRoute(page);
    const startBefore = await page.locator('#route-from').inputValue();
    await startPicking(page);
    await page.getByRole('navigation', { name: 'Katlar' }).getByRole('button', { name: 'Z — Zemin Kat', exact: true }).click();
    // about 300 m east of the building
    const outside: LonLat = [data.venue.center[0] + 0.0036, data.venue.center[1]];
    await centreOn(page, outside, 18);
    await tapMapAt(page, outside);
    await expect(page.getByTestId('pick-refusal')).toHaveText('Seçtiğiniz nokta binanın dışında. Bina içinde bir yere dokunun.');
    await expect(page.getByTestId('pick-refusal')).toHaveAttribute('role', 'alert');
    // still picking; the start has not changed
    await expect(page.getByTestId('pick-bar')).toBeVisible();
    await page.getByTestId('pick-cancel').click();
    await expect(page.locator('#route-from')).toHaveValue(startBefore);
  });

  test('D8c: a tap in a room that is not open to visitors is refused', async ({ page }) => {
    await openDemo(page);
    // A point well inside a back-of-house area of the ground floor. Such areas
    // wrap around stair cores and toilets, so the point is searched for, not
    // taken as the average of the corners (which lies in the stair core).
    const closed = await page.evaluate(async () => {
      const data = await (await fetch('/packs/demo-avm.json')).json();
      const unit = data.features.units.features.find((f: { properties: { level: number; render: string } }) => f.properties.level === 0 && f.properties.render === 'nonpublic');
      const ring = unit.geometry.coordinates[0] as Array<[number, number]>;
      const inside = (x: number, y: number) => {
        let hit = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [xi, yi] = ring[i]!;
          const [xj, yj] = ring[j]!;
          if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
        }
        return hit;
      };
      const xs = ring.map((p) => p[0]);
      const ys = ring.map((p) => p[1]);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      let best: [number, number] | null = null;
      let depth = -1;
      for (let i = 1; i < 40; i++) {
        for (let j = 1; j < 40; j++) {
          const x = x0 + ((x1 - x0) * i) / 40;
          const y = y0 + ((y1 - y0) * j) / 40;
          if (!inside(x, y)) continue;
          // how far the nearest sample outside the area is: a measure of depth
          let d = Infinity;
          for (let a = 0; a < 16; a++) {
            for (let r = 1; r <= 12 && r < d; r++) {
              const px = x + (Math.cos((a * Math.PI) / 8) * r * (x1 - x0)) / 40;
              const py = y + (Math.sin((a * Math.PI) / 8) * r * (y1 - y0)) / 40;
              if (!inside(px, py)) d = r;
            }
          }
          if (d > depth) {
            depth = d;
            best = [x, y];
          }
        }
      }
      return best;
    });
    expect(closed).not.toBeNull();
    await openRoute(page);
    await startPicking(page);
    await page.getByRole('navigation', { name: 'Katlar' }).getByRole('button', { name: 'Z — Zemin Kat', exact: true }).click();
    await centreOn(page, closed!, 20);
    await tapMapAt(page, closed!);
    await expect(page.getByTestId('pick-refusal')).toHaveText('Buradan başlanamaz. Bir koridora ya da bir mağazaya dokunun.');
    await expect(page.getByTestId('pick-bar')).toBeVisible();
  });

  test('D8e: a tap on a floor without a plan is refused, and says so', async ({ page }) => {
    await openDemo(page);
    const data = await pack(page);
    await openRoute(page);
    await startPicking(page);
    await page.getByRole('button', { name: 'T — Teras — Kat planı hazırlanıyor' }).click();
    await expect(page.getByTestId('pick-bar')).toContainText('Bu katın planı yok');
    await centreOn(page, data.venue.center, 18);
    // a point of the map that nothing lies over (the notice takes the middle)
    const free = await page.evaluate(() => {
      const canvas = document.querySelector('.indoor-map canvas')!;
      const box = canvas.getBoundingClientRect();
      for (let fy = 0.95; fy > 0.05; fy -= 0.05) {
        for (let fx = 0.05; fx < 1; fx += 0.05) {
          const x = box.left + box.width * fx;
          const y = box.top + box.height * fy;
          if (y < window.innerHeight && document.elementFromPoint(x, y) === canvas) return [x, y];
        }
      }
      return null;
    });
    expect(free, 'some part of the map is in view and uncovered').not.toBeNull();
    await page.mouse.click(free![0]!, free![1]!);
    await expect(page.getByTestId('pick-refusal')).toHaveText('Bu katın planı yok; başlangıç noktası burada seçilemez. Planı olan bir kata geçin.');
    await expect(page.getByTestId('pick-bar')).toBeVisible();
  });

  test('D9: a start set by link is shown, with a marker on its floor, before any destination', async ({ page }) => {
    await openDemo(page);
    const gate = named(await pack(page), 'Kapı 4');
    await openDemo(page, `?from=${gate.id}`);
    const bar = page.getByTestId('start-bar');
    await expect(bar).toContainText('Başlangıç: Kapı 4 · Alt Zemin');
    await expect(bar).toContainText('Şimdi gideceğiniz yeri arayın');
    await expect(page.getByTestId('floor-name')).toHaveText('Alt Zemin');
    await settled(page);
    const markers = await map<Array<{ kind: string; level: number }>>(
      page,
      "return map.querySourceFeatures('markers').map((f) => f.properties);",
    );
    expect(markers).toContainEqual({ kind: 'start', level: -1 });
    // it stays while a destination is being looked for, and is then used
    await openPlace(page, 'papatya');
    await expect(bar).toBeVisible();
    await page.getByTestId('directions').click();
    await expect(page.locator('#route-from')).toHaveValue(gate.id);
    await expect(bar).toHaveCount(0);
    // removable
    await openDemo(page, `?from=${gate.id}`);
    await page.getByTestId('start-remove').click();
    await expect(page.getByTestId('start-bar')).toHaveCount(0);
    await settled(page);
    expect(await map<number>(page, "return map.querySourceFeatures('markers').length;")).toBe(0);
  });

  test('D9: "Buradan başla" shows the start as well', async ({ page }) => {
    await openDemo(page);
    await openPlace(page, 'kahve limani');
    await page.getByTestId('start-here').click();
    await expect(page.getByTestId('start-bar')).toContainText('Başlangıç: Kahve Limanı · Zemin Kat');
    await page.locator('#place-search').fill('');
    await openPlace(page, 'sinema');
    await page.getByTestId('directions').click();
    await expect(page.getByTestId('route-steps').locator('li').first()).toContainText('Kahve Limanı');
  });

  test('D9: a link that names a start, a destination or a floor that does not exist says so', async ({ page }) => {
    await openDemo(page, '?from=nowhere&to=nothing&level=99');
    const problems = page.getByTestId('link-problems');
    await expect(problems).toHaveAttribute('role', 'alert');
    await expect(problems).toContainText("Bağlantıdaki başlangıç noktası bu AVM'de bulunamadı");
    await expect(problems).toContainText("Bağlantıdaki varış noktası bu AVM'de bulunamadı");
    await expect(problems).toContainText("Bağlantıdaki kat bu AVM'de yok");
    await expect(page.getByTestId('floor-name')).toHaveText('Zemin Kat');
    await expect(page.getByTestId('start-bar')).toHaveCount(0);
    await problems.getByRole('button', { name: 'Kapat' }).click();
    await expect(problems).toHaveCount(0);
    // a good link shows no such notice
    await openDemo(page, '?level=2');
    await expect(page.getByTestId('floor-name')).toHaveText('2. Kat');
    await expect(page.getByTestId('link-problems')).toHaveCount(0);
  });
});

test.describe('independent check: the map itself (D13, D15d, D20, D21)', () => {
  // Found while looking at screenshots of this work, not by the check: a map
  // asked for another floor while it was still loading showed, for a moment,
  // the floor it had been built with — also under "Teras", which has no plan.
  test('the map never shows one floor\'s drawing under another floor\'s name', async ({ page }) => {
    await openDemo(page);
    const canvasOpacity = () => page.locator('.indoor-map canvas').evaluate((el) => getComputedStyle(el).opacity);
    await page.getByRole('button', { name: 'T — Teras — Kat planı hazırlanıyor' }).click();
    // a floor without a plan: nothing is drawn, from the very moment it is chosen
    await expect(page.getByTestId('indoor-map')).toHaveAttribute('data-blank', 'true');
    expect(await canvasOpacity()).toBe('0');
    await settled(page);
    expect(await map<number>(page, "return map.queryRenderedFeatures({ layers: ['units-fill'] }).length;")).toBe(0);
    await page.getByRole('navigation', { name: 'Katlar' }).getByRole('button', { name: 'Z — Zemin Kat', exact: true }).click();
    await expect(page.getByTestId('indoor-map')).not.toHaveAttribute('data-blank', 'true');
    expect(await canvasOpacity()).toBe('1');

    // The map is built anew when one returns from the list view. A floor chosen
    // before it has loaded must not appear over the floor the map was built with.
    await page.getByRole('button', { name: 'Liste görünümü' }).click();
    await page.getByRole('button', { name: 'Harita görünümü' }).click();
    await page.getByRole('navigation', { name: 'Katlar' }).getByRole('button', { name: '2. Kat', exact: true }).click();
    const seen: string[] = [];
    for (let i = 0; i < 40; i++) {
      const state = await page.evaluate(() => {
        const el = document.querySelector<HTMLElement>('[data-testid="indoor-map"]')!;
        const canvas = el.querySelector('canvas');
        const m = (window as unknown as { __avmMap?: { queryRenderedFeatures(o: unknown): Array<{ properties: { level: number } }> } }).__avmMap;
        let levels: number[] = [];
        try {
          levels = [...new Set((m?.queryRenderedFeatures({ layers: ['units-fill'] }) ?? []).map((f) => f.properties.level))];
        } catch {
          /* the style is not ready yet: nothing is drawn */
        }
        return {
          visible: Boolean(canvas) && getComputedStyle(canvas!).opacity !== '0',
          levels,
          ready: el.dataset.ready === 'true' && !el.dataset.stale,
          name: document.querySelector('[data-testid="floor-name"]')!.textContent,
        };
      });
      seen.push(JSON.stringify(state));
      expect(state.name).toBe('2. Kat');
      if (state.visible) expect(state.levels.filter((lv) => lv !== 2), seen.join('\n')).toEqual([]);
      if (state.ready && state.levels.includes(2)) break;
      await page.waitForTimeout(50);
    }
    await expect(page.getByTestId('indoor-map')).not.toHaveAttribute('data-stale', 'true');
    await settled(page);
    expect(await map<number[]>(page, "return [...new Set(map.queryRenderedFeatures({ layers: ['units-fill'] }).map((f) => f.properties.level))];")).toEqual([2]);
    expect(await canvasOpacity()).toBe('1');
  });

  test('D13: stores carry the pictogram of their category on the map, in both colour schemes; the legend explains it', async ({ page }) => {
    await openDemo(page);
    const state = () =>
      map<{ icon: unknown; images: boolean[]; drawn: number; withIcon: number }>(
        page,
        `const drawn = map.queryRenderedFeatures({ layers: ['labels'] });
         return {
           icon: map.getLayoutProperty('labels', 'icon-image'),
           images: ['shop', 'food', 'leisure', 'service', 'market', 'health'].map((g) => map.hasImage('badge-' + g + '-' + g)),
           drawn: drawn.length,
           // every store drawn has a pictogram, and the picture for it exists
           withIcon: drawn.filter((f) => /^badge-/.test(f.properties.icon) && map.hasImage(f.properties.icon)).length,
         };`,
      );
    const normal = await state();
    expect(normal.icon).toEqual(['get', 'icon']);
    expect(normal.images).toEqual([true, true, true, true, true, true]);
    expect(normal.drawn).toBeGreaterThan(8);
    expect(normal.withIcon).toBe(normal.drawn);
    // every store of the floor is marked once the map is zoomed in on it
    const data = await pack(page);
    const store = named(data, 'Kahve Limanı');
    await centreOn(page, store.point, 20);
    const near = await map<string[]>(page, "return map.queryRenderedFeatures({ layers: ['labels'] }).map((f) => f.properties.label_tr);");
    expect(near).toContain('Kahve Limanı');
    // high contrast: every unit is white, the pictograms are still there
    await page.getByRole('button', { name: 'Yüksek karşıtlık' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
    await settled(page);
    expect(await map<unknown>(page, "return map.getPaintProperty('units-fill', 'fill-color');")).toBe('#ffffff');
    const high = await state();
    expect(high.images).toEqual([true, true, true, true, true, true]);
    expect(high.withIcon).toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Gösterim' }).click();
    await expect(page.getByTestId('legend-category-cue')).toContainText('kategorisinin simgesiyle');
  });

  test('D13: the escalator of unknown direction has a mark of its own on the map, in lists and in the legend', async ({ page }) => {
    await openDemo(page, '?level=1');
    const info = await map<{ icon: string; plain: boolean; marked: boolean; differ: boolean; opacity: unknown }>(
      page,
      `const k2 = map.querySourceFeatures('places').find((f) => f.properties.label_tr === 'Yürüyen Merdiven K2');
       const bytes = (name) => Array.from(map.getImage(name).data.data);
       const a = bytes('badge-escalator-vertical');
       const b = bytes('badge-escalator-vertical-unknown');
       return {
         icon: k2.properties.icon,
         plain: map.hasImage('badge-escalator-vertical'),
         marked: map.hasImage('badge-escalator-vertical-unknown'),
         differ: a.some((v, i) => v !== b[i]),
         opacity: map.getPaintProperty('facilities', 'icon-opacity'),
       };`,
    );
    expect(info.icon).toBe('badge-escalator-vertical-unknown');
    expect(info.plain && info.marked && info.differ).toBe(true);
    // no longer told apart by a fainter icon alone
    expect(info.opacity).toBeUndefined();
    await page.getByRole('button', { name: 'Gösterim' }).click();
    const entry = page.getByTestId('legend-unknown-escalator');
    await expect(entry).toContainText('yönü doğrulanmadı');
    await expect(entry.locator('.badge-mark')).toHaveText('?');
    await page.keyboard.press('Escape');
    await searchFor(page, 'K2');
    await expect(page.getByTestId('sheet-results').locator('.row').first().locator('.badge-mark')).toHaveText('?');
  });

  test('D15d: the map controls, the map\'s own label and the legend line follow the language', async ({ page }) => {
    await openDemo(page);
    const controls = page.getByRole('group', { name: 'Harita denetimleri' });
    await expect(controls.getByRole('button')).toHaveCount(3);
    for (const name of ['Yakınlaştır', 'Uzaklaştır', 'Tüm binayı göster']) await expect(controls.getByRole('button', { name })).toBeVisible();
    await expect(page.locator('.indoor-map canvas')).toHaveAttribute('aria-label', 'Harita');
    // nothing on the map is named in English while the app speaks Turkish
    const english = await page.locator('.stage-map').evaluate((el) =>
      [...el.querySelectorAll('[aria-label], [title]')]
        .map((node) => `${node.getAttribute('aria-label') ?? ''} ${node.getAttribute('title') ?? ''}`)
        .filter((text) => /\b(zoom|map|reset|bearing|compass)\b/i.test(text)),
    );
    expect(english).toEqual([]);
    await page.getByRole('button', { name: 'Gösterim' }).click();
    await expect(page.getByTestId('legend-attribution')).toHaveText('Demo AVM: yapay örnek veri (üçüncü taraf kaynağı yok).');
    await page.keyboard.press('Escape');

    await page.getByTestId('lang-toggle').click();
    const controlsEn = page.getByRole('group', { name: 'Map controls' });
    for (const name of ['Zoom in', 'Zoom out', 'Show the whole building']) await expect(controlsEn.getByRole('button', { name })).toBeVisible();
    await expect(page.locator('.indoor-map canvas')).toHaveAttribute('aria-label', 'Map');
    await page.getByRole('button', { name: 'Legend' }).click();
    await expect(page.getByTestId('legend-attribution')).toHaveText('Demo AVM: synthetic sample data (no third-party source).');
  });

  test('D15d, D21: the zoom buttons work, and the reset button returns to the building\'s own bearing, not to north', async ({ page }) => {
    await openDemo(page);
    await settled(page);
    const first = await map<{ zoom: number; bearing: number }>(page, 'return { zoom: map.getZoom(), bearing: map.getBearing() };');
    expect(Math.abs(first.bearing)).toBeGreaterThan(1);
    await page.getByTestId('zoom-in').click();
    await settled(page);
    expect(await map<number>(page, 'return map.getZoom();')).toBeGreaterThan(first.zoom + 0.5);
    await page.getByTestId('zoom-out').click();
    await page.getByTestId('zoom-out').click();
    await settled(page);
    expect(await map<number>(page, 'return map.getZoom();')).toBeLessThan(first.zoom - 0.5);
    await map(page, 'map.jumpTo({ bearing: 140, pitch: 30 });');
    await page.getByTestId('reset-view').click();
    await settled(page);
    const back = await map<{ zoom: number; bearing: number; pitch: number }>(page, 'return { zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() };');
    expect(back.bearing).toBeCloseTo(first.bearing, 1);
    expect(back.zoom).toBeCloseTo(first.zoom, 1);
    expect(back.pitch).toBeCloseTo(0, 1);
  });

  test('D20: switching language or contrast keeps the map, its camera, the tilt, the floor, the selection and the route', async ({ page }) => {
    await openDemo(page);
    await openRoute(page);
    await page.getByRole('navigation', { name: 'Katlar' }).getByRole('button', { name: '2. Kat', exact: true }).click();
    await page.locator('.tools').getByRole('button', { name: '2,5B' }).click();
    await settled(page);
    await map(page, 'map.__kept = true; map.jumpTo({ zoom: 19.3, bearing: 33 });');
    await settled(page);
    const snapshot = () =>
      map<{ kept: boolean; zoom: number; bearing: number; pitch: number; centre: [number, number]; route: number; text: unknown; fill: unknown }>(
        page,
        `return {
           kept: map.__kept === true,
           zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch(),
           centre: [map.getCenter().lng, map.getCenter().lat],
           route: map.querySourceFeatures('route').length,
           text: map.getLayoutProperty('labels', 'text-field'),
           fill: map.getPaintProperty('background', 'background-color'),
         };`,
      );
    const before = await snapshot();
    expect(before.pitch).toBeGreaterThan(40);
    expect(before.route).toBeGreaterThan(0);
    expect(before.text).toEqual(['get', 'label_tr']);

    const same = (now: Awaited<ReturnType<typeof snapshot>>) => {
      expect(now.kept, 'the map was not built anew').toBe(true);
      expect(now.zoom).toBeCloseTo(before.zoom, 3);
      expect(now.bearing).toBeCloseTo(before.bearing, 3);
      expect(now.pitch).toBeCloseTo(before.pitch, 3);
      expect(now.centre[0]).toBeCloseTo(before.centre[0], 6);
      expect(now.centre[1]).toBeCloseTo(before.centre[1], 6);
      expect(now.route).toBe(before.route);
    };

    await page.getByTestId('lang-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await settled(page);
    const english = await snapshot();
    same(english);
    expect(english.text).toEqual(['get', 'label_en']);
    await expect(page.getByTestId('floor-name')).toHaveText('2. Kat');
    await expect(page.getByTestId('route-panel')).toContainText('Sinema Demo');
    await expect(page.locator('.tools').getByRole('button', { name: '2.5D' })).toHaveAttribute('aria-pressed', 'true');

    await page.getByRole('button', { name: 'High contrast' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
    await settled(page);
    const contrast = await snapshot();
    same(contrast);
    expect(contrast.fill).toBe('#ffffff');
    await page.getByRole('button', { name: 'High contrast' }).click();
    await settled(page);
    expect((await snapshot()).fill).toBe('#e8ecf0');
  });

  test('D20, D1: without a signal, switching language or contrast neither blanks the map nor fetches anything', async ({ page, context }) => {
    await openDemo(page);
    await settled(page);
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));
    const drawn = () => map<number>(page, "return map.queryRenderedFeatures({ layers: ['units-fill'] }).length;");
    const labelled = () => map<number>(page, "return map.queryRenderedFeatures({ layers: ['labels', 'facilities'] }).length;");
    const unitsBefore = await drawn();
    const labelsBefore = await labelled();
    expect(unitsBefore).toBeGreaterThan(20);
    expect(labelsBefore).toBeGreaterThan(10);
    await context.setOffline(true);
    await page.getByTestId('lang-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await settled(page);
    expect(await drawn()).toBe(unitsBefore);
    expect(await labelled()).toBe(labelsBefore);
    await page.getByRole('button', { name: 'High contrast' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
    await settled(page);
    expect(await drawn()).toBe(unitsBefore);
    expect(await labelled()).toBe(labelsBefore);
    // search and a route still work, as before
    await openRoute(page);
    expect(await map<number>(page, "return map.querySourceFeatures('route').length;")).toBeGreaterThan(0);
    expect(requests).toEqual([]);
    await context.setOffline(false);
  });

  test('D21: a kiosk answers a tap on its shape, and a parking zone a tap anywhere on it', async ({ page }) => {
    await openDemo(page);
    const data = await pack(page);
    // Labels and pictograms are hidden for this test, so that the tap can only land on the shape.
    const hideSymbols = () => map(page, "for (const id of ['labels', 'facilities', 'unit-numbers']) map.setLayoutProperty(id, 'visibility', 'none');");
    const kiosk = named(data, 'Demo Dondurma');
    expect(kiosk.kiosk_id).toBeTruthy();
    await hideSymbols();
    await centreOn(page, kiosk.point, 21);
    await tapMapAt(page, kiosk.point);
    await expect(page.getByTestId('place-details').getByRole('heading', { level: 2 })).toHaveText('Demo Dondurma');

    await openDemo(page, '?level=-2');
    await hideSymbols();
    const zone = named(data, 'P2 – B');
    // a point of the zone well away from its label: 60 % of the way to one of its corners
    const away = await page.evaluate(async (label: LonLat) => {
      const all = await (await fetch('/packs/demo-avm.json')).json();
      const unit = all.features.units.features.find((f: { properties: { label_tr: string | null } }) => f.properties.label_tr === 'P2 – B');
      const ring = unit.geometry.coordinates[0] as Array<[number, number]>;
      const inside = (x: number, y: number) => {
        let hit = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [xi, yi] = ring[i]!;
          const [xj, yj] = ring[j]!;
          if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
        }
        return hit;
      };
      const far = [...ring].sort((a, b) => Math.hypot(b[0] - label[0], b[1] - label[1]) - Math.hypot(a[0] - label[0], a[1] - label[1]));
      for (const corner of far) {
        const point: [number, number] = [label[0] + (corner[0] - label[0]) * 0.6, label[1] + (corner[1] - label[1]) * 0.6];
        if (inside(point[0], point[1])) return point;
      }
      return null;
    }, zone.point);
    expect(away).not.toBeNull();
    await centreOn(page, away!, 19);
    await tapMapAt(page, away!);
    await expect(page.getByTestId('place-details').getByRole('heading', { level: 2 })).toHaveText('P2 – B');
  });
});

test.describe('independent check: reporting a problem (D16)', () => {
  /** A small picture, drawn in the page: a stand-in for a photo of a shop sign. */
  const picture = async (page: Page) =>
    Buffer.from(
      await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 1600;
        canvas.height = 1200;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#c28500';
        ctx.fillRect(0, 0, 1600, 1200);
        ctx.fillStyle = '#12324a';
        ctx.fillRect(200, 300, 1200, 500);
        return canvas.toDataURL('image/png').split(',')[1]!;
      }),
      'base64',
    );
  const stored = (page: Page) => page.evaluate(() => JSON.parse(window.localStorage.getItem('avm.reports') || '[]'));

  test('an empty report is refused, with an error that is announced', async ({ page }) => {
    await openDemo(page);
    await openPlace(page, 'kahve limani');
    await page.getByTestId('place-details').getByRole('button', { name: 'Sorun bildir' }).click();
    await page.getByTestId('report-send').click();
    const error = page.getByTestId('report-error');
    await expect(error).toHaveText('Bir sorun türü seçin ya da bir açıklama yazın.');
    await expect(error).toHaveAttribute('role', 'alert');
    await expect(page.locator('#report-type')).toHaveAttribute('aria-invalid', 'true');
    expect(await page.locator('#report-type').getAttribute('aria-describedby')).toBe(await error.getAttribute('id'));
    expect(await stored(page)).toHaveLength(0);
    // "other" says nothing by itself
    await page.locator('#report-type').selectOption('other');
    await expect(error).toHaveCount(0);
    await page.locator('#report-note').fill('   ');
    await page.getByTestId('report-send').click();
    await expect(page.getByTestId('report-error')).toHaveText('“Diğer” için kısa bir açıklama yazın.');
    expect(await stored(page)).toHaveLength(0);
    // a description alone is enough
    await page.locator('#report-type').selectOption('');
    await page.locator('#report-note').fill('Tabela eski adı gösteriyor');
    await page.getByTestId('report-send').click();
    await expect(page.getByTestId('report-thanks')).toBeVisible();
    const reports = await stored(page);
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ type: '', note: 'Tabela eski adı gösteriyor', hasPhoto: false, placeName: 'Kahve Limanı' });
  });

  test('a photo can come from the camera or the gallery, and a reduced copy is kept with the report', async ({ page }) => {
    await openDemo(page);
    await openPlace(page, 'kahve limani');
    await page.getByTestId('place-details').getByRole('button', { name: 'Sorun bildir' }).click();
    const file = page.locator('#report-photo');
    // no `capture`: the phone offers both the camera and the pictures already taken
    expect(await file.getAttribute('capture')).toBeNull();
    await expect(file).toHaveAttribute('accept', 'image/*');
    await expect(page.getByRole('dialog')).toContainText('Küçültülmüş bir kopyası bildirimle birlikte yalnızca bu cihazda saklanır');
    await page.locator('#report-type').selectOption('moved');
    await file.setInputFiles({ name: 'tabela.png', mimeType: 'image/png', buffer: await picture(page) });
    await page.getByTestId('report-send').click();
    await expect(page.getByTestId('report-thanks')).toBeVisible();
    await expect(page.getByTestId('report-photo-not-kept')).toHaveCount(0);
    const reports = await stored(page);
    expect(reports).toHaveLength(1);
    expect(reports[0].hasPhoto).toBe(true);
    expect(reports[0].photo).toMatch(/^data:image\/jpeg;base64,/);
    // a reduced copy: the 1600 × 1200 picture is kept at 960 × 720
    const size = await page.evaluate(async (url: string) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      return [image.naturalWidth, image.naturalHeight];
    }, reports[0].photo as string);
    expect(size).toEqual([960, 720]);

    // "My reports" lists what is on the device; each entry can be removed
    await page.getByTestId('my-reports-open').click();
    const list = page.getByTestId('my-reports');
    await expect(list.locator('li')).toHaveCount(1);
    await expect(list).toContainText('Kahve Limanı');
    await expect(list).toContainText('Mağaza taşınmış');
    await expect(list.getByRole('img', { name: 'Fotoğrafın küçültülmüş kopyası' })).toBeVisible();
    await list.getByRole('button', { name: /Bildirimi sil/ }).click();
    await expect(list).toContainText('Bu cihazda saklanan bildirim yok.');
    expect(await stored(page)).toHaveLength(0);
  });

  test('when the device cannot keep the photo, the report is kept without it and the screen says so', async ({ page }) => {
    await page.addInitScript(() => {
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function patched(key: string, value: string) {
        if (value.includes('data:image')) throw new DOMException('quota', 'QuotaExceededError');
        return setItem.call(this, key, value);
      };
    });
    await openDemo(page);
    await openPlace(page, 'kahve limani');
    await page.getByTestId('place-details').getByRole('button', { name: 'Sorun bildir' }).click();
    await page.locator('#report-type').selectOption('closed');
    await page.locator('#report-photo').setInputFiles({ name: 'tabela.png', mimeType: 'image/png', buffer: await picture(page) });
    await page.getByTestId('report-send').click();
    await expect(page.getByTestId('report-photo-not-kept')).toHaveText('Fotoğraf saklanamadı; bildirim fotoğrafsız kaydedildi.');
    await expect(page.getByTestId('report-not-stored')).toHaveCount(0);
    const reports = await stored(page);
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({ type: 'closed', hasPhoto: false, photo: null });
  });

  test('a file that is not a picture is not kept either, and the report still is', async ({ page }) => {
    await openDemo(page);
    await page.getByTestId('report-tool').click();
    await page.locator('#report-type').selectOption('wrong_facility');
    await page.locator('#report-photo').setInputFiles({ name: 'not-a-picture.png', mimeType: 'image/png', buffer: Buffer.from('this is text') });
    await page.getByTestId('report-send').click();
    await expect(page.getByTestId('report-photo-not-kept')).toBeVisible();
    expect(await stored(page)).toHaveLength(1);
  });

  test('a report about the mall or a floor needs no selected place', async ({ page }) => {
    await openDemo(page, '?level=1');
    await expect(page.getByTestId('place-details')).toHaveCount(0);
    await page.getByTestId('report-tool').click();
    await expect(page.getByTestId('report-subject')).toHaveText('Demo AVM · 1. Kat');
    await page.locator('#report-note').fill('Asansör çalışmıyor');
    await page.getByTestId('report-send').click();
    await expect(page.getByTestId('report-thanks')).toContainText('bu cihazda saklandı');
    const reports = await stored(page);
    expect(reports[0]).toMatchObject({ placeId: null, placeName: 'Demo AVM · 1. Kat', level: 1, note: 'Asansör çalışmıyor' });
    // nothing was sent anywhere, and the dialog keeps saying so
    await expect(page.getByTestId('report-prototype-note')).toContainText('Prototip: bildirimler yalnızca bu cihazda saklanır.');
    await expect(page.getByTestId('report-prototype-note')).toContainText('o zamana kadar hiçbir bildirim bir yere gönderilmez');
  });
});
