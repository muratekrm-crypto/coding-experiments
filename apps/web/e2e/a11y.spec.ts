import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openDemo, openPlace, searchFor } from './helpers';

/**
 * Automated accessibility checks (axe-core) against WCAG 2.0, 2.1 and 2.2,
 * levels A and AA, on every screen and panel of the app.
 *
 * This is the part of an audit that a machine can do: names and roles,
 * contrast of text, labels of form fields, landmark and heading structure.
 * It does not replace a person with a screen reader, and it cannot see what is
 * painted on the map canvas — which is why every floor also has a list view.
 */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function violations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return results.violations.map(
    (v) => `${v.id} [${v.impact}] ${v.help}: ${v.nodes.slice(0, 4).map((n) => n.target.join(' ')).join(' | ')}`,
  );
}

async function highContrast(page: Page) {
  await page.getByRole('button', { name: 'Yüksek karşıtlık' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
}

test.describe('accessibility (axe-core, WCAG 2.2 AA rules)', () => {
  test('mall list', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('mall-count')).toHaveText(/\d+ AVM/);
    expect(await violations(page)).toEqual([]);
  });

  test('mall list, high contrast', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('mall-count')).toHaveText(/\d+ AVM/);
    await highContrast(page);
    expect(await violations(page)).toEqual([]);
  });

  test('a real mall page', async ({ page }) => {
    await page.goto('/avm/kanyon-sisli/');
    await expect(page.getByTestId('plan-pending')).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });

  test('data and privacy page', async ({ page }) => {
    await page.goto('/hakkinda/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });

  test('indoor map, as it opens', async ({ page }) => {
    await openDemo(page);
    expect(await violations(page)).toEqual([]);
  });

  test('indoor map in English and in high contrast', async ({ page }) => {
    await openDemo(page);
    await page.getByTestId('lang-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByTestId('indoor-map')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    expect(await violations(page)).toEqual([]);
    await page.getByRole('button', { name: 'High contrast' }).click();
    await expect(page.getByTestId('indoor-map')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
    expect(await violations(page)).toEqual([]);
  });

  test('search results and quick chips', async ({ page }) => {
    await openDemo(page);
    await searchFor(page, 'kahve');
    expect(await violations(page)).toEqual([]);
    await page.locator('#place-search').fill('');
    await page.getByRole('button', { name: 'Mescit' }).click();
    await expect(page.getByTestId('sheet-results')).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });

  test('place details', async ({ page }) => {
    await openDemo(page);
    await openPlace(page, 'kahve limani');
    expect(await violations(page)).toEqual([]);
  });

  test('directions with steps', async ({ page }) => {
    await openDemo(page);
    await openPlace(page, 'sinema');
    await page.getByTestId('directions').click();
    await expect(page.getByTestId('route-steps')).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });

  test('list view of a floor, and a floor without a plan', async ({ page }) => {
    await openDemo(page);
    await page.getByRole('button', { name: 'Liste görünümü' }).click();
    await expect(page.getByTestId('floor-list')).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await page.getByRole('button', { name: 'T — Teras — Kat planı hazırlanıyor' }).click();
    await expect(page.getByTestId('floor-list')).toContainText('Teras Kafe Demo');
    expect(await violations(page)).toEqual([]);
  });

  test('dialogs: report a problem, parked car, legend', async ({ page }) => {
    await openDemo(page);
    await openPlace(page, 'kahve limani');
    await page.getByTestId('place-details').getByRole('button', { name: 'Sorun bildir' }).click();
    await expect(page.locator('#report-type')).toBeVisible();
    expect(await violations(page)).toEqual([]);
    // the form refusing an empty report, and the list of reports kept on the device
    await page.getByTestId('report-send').click();
    await expect(page.getByTestId('report-error')).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await page.locator('#report-type').selectOption('closed');
    await page.getByTestId('report-send').click();
    await expect(page.getByTestId('report-thanks')).toBeVisible();
    await page.getByTestId('my-reports-open').click();
    await expect(page.getByTestId('my-reports')).toContainText('Kahve Limanı');
    expect(await violations(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Arabam nerede?' }).click();
    await expect(page.locator('#parked-note')).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Gösterim' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });

  test('a link that names nothing, a start set by link, the QR link, and picking a start on the map', async ({ page }) => {
    await openDemo(page, '?from=nowhere&to=nothing&level=99');
    await expect(page.getByTestId('link-problems')).toBeVisible();
    expect(await violations(page)).toEqual([]);
    const gate = await page.evaluate(async () => {
      const pack = await (await fetch('/packs/demo-avm.json')).json();
      return pack.places.find((p: { gate_label?: string }) => p.gate_label === 'Kapı 4').id as string;
    });
    await openDemo(page, `?from=${gate}`);
    await expect(page.getByTestId('start-bar')).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await openPlace(page, 'sinema');
    await page.getByTestId('qr-link').getByRole('button').first().click();
    await expect(page.getByTestId('qr-link').locator('input')).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await page.getByTestId('directions').click();
    await page.locator('#route-from').selectOption('__pick');
    await expect(page.getByTestId('pick-bar')).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });

  test('directions in high contrast, with the stroller option', async ({ page }) => {
    await openDemo(page);
    await highContrast(page);
    await openPlace(page, 'sinema');
    await page.getByTestId('directions').click();
    await page.getByRole('radio', { name: 'Bebek arabası' }).click();
    await expect(page.getByTestId('profile-hint')).toContainText('asansör');
    expect(await violations(page)).toEqual([]);
  });
});
