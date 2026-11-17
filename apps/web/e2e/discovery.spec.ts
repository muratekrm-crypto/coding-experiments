import { expect, test } from '@playwright/test';

test.describe('mall discovery', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('mall-count')).toHaveText(/\d+ AVM/);
  });

  test('says plainly that the registry is an unverified draft', async ({ page }) => {
    await expect(page.getByTestId('draft-note')).toContainText('doğrulanmadı');
  });

  test('counts real malls only: the sample venue is listed but not counted', async ({ page }) => {
    const registry = await (await page.request.get('/data/registry.json')).json();
    await expect(page.getByTestId('mall-count')).toHaveText(`${registry.malls.length} AVM`);
    await expect(page.locator('.mall-card')).toHaveCount(registry.malls.length + 1);
  });

  test('lists Demo AVM first, marked as sample data', async ({ page }) => {
    const demo = page.getByTestId('demo-card');
    await expect(demo).toContainText('Demo AVM');
    await expect(demo).toContainText('Örnek veri');
    await expect(demo).toContainText('gerçek bir AVM değildir');
  });

  test('every real mall is shown as "Kat planı hazırlanıyor", never with a map', async ({ page }) => {
    const cards = page.locator('.mall-card:not(.demo)');
    expect(await cards.count()).toBeGreaterThan(150);
    await expect(cards.locator('.plan-tag').first()).toHaveText('Kat planı hazırlanıyor');
    expect(await cards.locator('.plan-tag').count()).toBe(await cards.count());
  });

  test('search is Turkish-aware and filters work', async ({ page }) => {
    await page.locator('#mall-search').fill('ISTINYE');
    await expect(page.locator('.mall-card .mall-name').first()).toHaveText('İstinyePark');
    await page.locator('#mall-search').fill('');
    await page.locator('#f-side').selectOption('Anadolu');
    const subs = await page.locator('.mall-card:not(.demo) .mall-sub').allTextContents();
    expect(subs.length).toBeGreaterThan(20);
    expect(subs.every((s) => s.includes('Anadolu'))).toBe(true);
  });

  test('favourites are kept on the device', async ({ page }) => {
    await page.locator('.mall-card:not(.demo) .fav').first().click();
    await page.reload();
    await expect(page.getByTestId('mall-count')).toHaveText(/\d+ AVM/);
    await page.getByRole('button', { name: 'Favoriler', exact: true }).click();
    await expect(page.locator('.mall-card')).toHaveCount(1);
  });

  test('a real mall page shows its sources and no floor plan', async ({ page }) => {
    await page.goto('/avm/istinyepark-sariyer/');
    await expect(page.getByTestId('plan-pending')).toContainText('Kat planı hazırlanıyor');
    await expect(page.getByTestId('mall-page')).toContainText('Doğrulanmadı');
    await expect(page.getByTestId('mall-page')).toContainText('OpenStreetMap');
    await expect(page.getByTestId('indoor-map')).toHaveCount(0);
    await expect(page.getByTestId('mall-page')).toContainText('henüz yapılmadı');
  });
});
