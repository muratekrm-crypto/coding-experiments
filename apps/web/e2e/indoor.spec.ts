import { expect, test } from '@playwright/test';
import { openDemo, openPlace, searchFor } from './helpers';

test.describe('Demo AVM indoor map', () => {
  test('is labelled as sample data and uses the mall\'s own floor names', async ({ page }) => {
    await openDemo(page);
    await expect(page.getByTestId('sample-banner')).toContainText('gerçek bir alışveriş merkezi değildir');
    const floors = page.getByRole('navigation', { name: 'Katlar' });
    // Each button is named by what it shows, then by the mall's own floor name.
    for (const name of ['-2 Otopark', 'AZ — Alt Zemin', 'Z — Zemin Kat', '1. Kat', '2. Kat']) {
      await expect(floors.getByRole('button', { name, exact: true })).toBeVisible();
    }
    await expect(floors.getByRole('button', { name: 'T — Teras — Kat planı hazırlanıyor' })).toBeVisible();
    await expect(page.getByTestId('floor-name')).toHaveText('Zemin Kat');
    await floors.getByRole('button', { name: 'AZ — Alt Zemin', exact: true }).click();
    await expect(page.getByTestId('floor-name')).toHaveText('Alt Zemin');
  });

  test('search: accent-insensitive, typo-tolerant, with facility synonyms', async ({ page }) => {
    await openDemo(page);
    await searchFor(page, 'kahve limani');
    await expect(page.getByTestId('sheet-results').locator('.row-title').first()).toHaveText('Kahve Limanı');
    await searchFor(page, 'KAHVE LİMNAI');
    await expect(page.getByTestId('sheet-results').locator('.row-title').first()).toHaveText('Kahve Limanı');
    await searchFor(page, 'tuvalet');
    await expect(page.getByTestId('sheet-results').locator('.row-title').first()).toContainText('WC');
    await searchFor(page, 'lavabo');
    await expect(page.getByTestId('sheet-results').locator('.row-title').first()).toContainText('WC');
    await searchFor(page, 'yürüyen merdiven');
    await expect(page.getByTestId('sheet-results').locator('.row-title').first()).toContainText('Yürüyen Merdiven');
  });

  test('quick chips list facilities', async ({ page }) => {
    await openDemo(page);
    await page.getByRole('button', { name: 'Mescit' }).click();
    await expect(page.getByTestId('sheet-results')).toContainText('Mescit (Kadın)');
    await page.getByRole('button', { name: 'Çıkışlar' }).click();
    await expect(page.getByTestId('sheet-results')).toContainText('Kapı 1');
    await expect(page.getByTestId('sheet-results')).toContainText('Metro Bağlantısı');
  });

  test('place details show floor, unit number, hours and verification state', async ({ page }) => {
    await openDemo(page);
    await openPlace(page, 'kahve limani');
    const details = page.getByTestId('place-details');
    await expect(details).toContainText('Kahve Limanı');
    await expect(details).toContainText('Zemin Kat');
    await expect(details).toContainText('Z-10');
    await expect(details).toContainText('Her gün 10:00–22:00');
    await expect(page.getByTestId('prov-sample')).toContainText('Örnek veri');
  });

  test('an escalator with an unknown direction says so and is not offered as known', async ({ page }) => {
    await openDemo(page);
    await openPlace(page, 'K2');
    await expect(page.getByTestId('direction')).toHaveText('Yön doğrulanmadı — rotalarda kullanılmaz');
  });

  test('directions across floors, with a step-free variant that uses a lift', async ({ page }) => {
    await openDemo(page);
    await openPlace(page, 'sinema');
    await page.getByTestId('directions').click();
    await expect(page.getByTestId('route-summary')).toContainText('dk');
    await expect(page.getByTestId('route-summary')).toContainText('Z → 2');
    const steps = page.getByTestId('route-steps');
    await expect(steps.locator('li').first()).toContainText('Başlangıç: Kapı 1');
    await expect(steps.locator('li').last()).toContainText('Varış: Sinema Demo (2-01) · 2. Kat');
    await page.getByRole('radio', { name: 'Basamaksız' }).click();
    await expect(steps).toContainText("2. Kat'a çıkın");
    await expect(steps).toContainText('Asansör');
    // Stairs and escalators are called by their names ("Merdiven S2 ile …"), so look for the words themselves.
    await expect(steps).not.toContainText(/merdiven|basamak/i);
    // the route is drawn on the floor it starts on
    await expect(page.getByTestId('floor-name')).toHaveText('Zemin Kat');
  });

  test('a QR-style link opens with the starting point and destination set', async ({ page }) => {
    await openDemo(page);
    const ids = await page.evaluate(async () => {
      const pack = await (await fetch('/packs/demo-avm.json')).json();
      const gate = pack.places.find((p: { gate_label?: string }) => p.gate_label === 'Kapı 4');
      const shop = pack.places.find((p: { name?: { tr?: string } }) => p.name?.tr === 'Papatya Çiçekçi');
      return { from: gate.id, to: shop.id };
    });
    await openDemo(page, `?from=${ids.from}&to=${ids.to}`);
    await expect(page.getByTestId('route-panel')).toContainText('Papatya Çiçekçi');
    await expect(page.locator('#route-from')).toHaveValue(ids.from);
    await expect(page.getByTestId('route-steps')).toContainText('Basamaklardan geçin');
    await page.getByRole('radio', { name: 'Basamaksız' }).click();
    await expect(page.getByTestId('route-steps')).toContainText('Rampadan geçin');
    await expect(page.getByTestId('floor-name')).toHaveText('Alt Zemin');
  });

  test('a floor without a plan shows the notice and the unplaced directory entries', async ({ page }) => {
    await openDemo(page);
    await page.getByRole('button', { name: 'T — Teras — Kat planı hazırlanıyor' }).click();
    await expect(page.getByTestId('plan-missing')).toContainText('Kat planı hazırlanıyor');
    await page.getByTestId('plan-missing').getByRole('button', { name: 'Liste görünümü' }).click();
    const list = page.getByTestId('floor-list');
    await expect(list).toContainText('Teras Kafe Demo');
    await expect(list).toContainText('Doğrulanmadı');
  });

  test('the list view is a complete alternative to the map', async ({ page }) => {
    await openDemo(page);
    await page.getByRole('button', { name: 'Liste görünümü' }).click();
    const list = page.getByTestId('floor-list');
    await expect(list.getByRole('heading', { name: /Girişler/ })).toBeVisible();
    await expect(list.getByRole('heading', { name: /Mağazalar/ })).toBeVisible();
    await expect(list.getByRole('heading', { name: /Tesisler/ })).toBeVisible();
    await list.getByRole('button', { name: /Kahve Limanı/ }).click();
    await expect(page.getByTestId('place-details')).toContainText('Z-10');
  });

  test('English keeps brand names and floor names as they are', async ({ page }) => {
    await openDemo(page);
    await page.getByTestId('lang-toggle').click();
    await expect(page.getByTestId('sample-banner')).toContainText('not a real shopping mall');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await openPlace(page, 'coffee');
    await expect(page.getByTestId('place-details')).toContainText('Kahve Limanı');
    await expect(page.getByTestId('place-details')).toContainText('Zemin Kat');
    await expect(page.getByTestId('place-details')).not.toContainText('Ground floor');
  });

  // The thanks used to say the report was "in the review queue". There is no
  // queue in the prototype, so it now says what is true: stored on this device.
  test('a report is stored on the device, and the screen says so', async ({ page }) => {
    await openDemo(page);
    await openPlace(page, 'kahve limani');
    await page.getByTestId('place-details').getByRole('button', { name: 'Sorun bildir' }).click();
    await expect(page.getByTestId('report-subject')).toHaveText('Kahve Limanı');
    await page.locator('#report-type').selectOption('closed');
    await page.locator('#report-note').fill('Deneme bildirimi');
    await page.getByTestId('report-send').click();
    await expect(page.getByTestId('report-thanks')).toContainText('bu cihazda saklandı');
    await expect(page.getByTestId('report-thanks')).not.toContainText('kuyruğuna alındı');
    await expect(page.getByTestId('report-prototype-note')).toContainText('yalnızca bu cihazda');
    await expect(page.getByTestId('report-prototype-note')).toContainText('İnceleme kuyruğu yönetim uygulamasıyla');
    const queued = await page.evaluate(() => JSON.parse(window.localStorage.getItem('avm.reports') || '[]'));
    expect(queued).toHaveLength(1);
    expect(queued[0].status).toBe('queued');
    expect(queued[0].placeName).toBe('Kahve Limanı');
  });

  test('remembers where the car is parked, on the device only', async ({ page }) => {
    await openDemo(page);
    await page.getByRole('button', { name: 'Arabam nerede?' }).click();
    await page.locator('#parked-note').fill('Sütun 14');
    await page.getByRole('button', { name: 'Park yerimi kaydet' }).click();
    await expect(page.getByTestId('parked-saved')).toContainText('P2 – A');
    await expect(page.getByTestId('parked-saved')).toContainText('-2 Otopark');
    await page.reload();
    await expect(page.getByTestId('indoor-map')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    await page.getByRole('button', { name: 'Arabam nerede?' }).click();
    await expect(page.getByTestId('parked-saved')).toContainText('Sütun 14');
  });

  test('every button has an accessible name', async ({ page }) => {
    await openDemo(page);
    await openPlace(page, 'kahve limani');
    // innerText leaves out text hidden with display:none, so an icon-only
    // button whose label is hidden on a phone is caught here.
    const unnamed = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('button, a[href], select, input')]
        .filter((el) => el.offsetParent !== null)
        .filter((el) => {
          const labelled = el.getAttribute('aria-label') || el.getAttribute('title');
          const forLabel = el.id ? document.querySelector(`label[for="${el.id}"]`) : null;
          return !(labelled || forLabel || el.innerText || '').toString().trim();
        })
        .map((el) => el.outerHTML.slice(0, 120)),
    );
    expect(unnamed).toEqual([]);
  });
});
