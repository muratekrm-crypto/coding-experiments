import { expect, type Page } from '@playwright/test';

export async function openDemo(page: Page, query = '') {
  await page.goto(`/avm/demo-avm/${query}`);
  await expect(page.getByTestId('indoor-map')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
}

export async function searchFor(page: Page, text: string) {
  await page.locator('#place-search').fill(text);
  await expect(page.getByTestId('sheet-results')).toBeVisible();
}

export async function openPlace(page: Page, text: string) {
  await searchFor(page, text);
  await page.getByTestId('sheet-results').locator('.row').first().click();
  await expect(page.getByTestId('place-details')).toBeVisible();
}
