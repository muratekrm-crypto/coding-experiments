import AxeBuilder from '@axe-core/playwright';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const API = `http://localhost:${process.env.E2E_API_PORT ?? 4100}`;
export const PASSWORD = 'correct horse battery staple 42';

let n = 0;
export function uniqueEmail(label: string): string {
  n += 1;
  return `${label}.${Date.now().toString(36)}${n}@e2e.test`;
}

export interface DevEmail {
  id: string;
  to: string;
  subject: string;
  template: string;
}

/** Latest email to `to` from the development mailbox (dev email preview API). */
export async function latestEmail(
  request: APIRequestContext,
  to: string,
  template?: string,
): Promise<{ text: string; html: string }> {
  let found: DevEmail | undefined;
  await expect
    .poll(
      async () => {
        const res = await request.get(`${API}/api/v1/dev/emails?to=${encodeURIComponent(to)}`);
        const body = (await res.json()) as { data: DevEmail[] };
        found = body.data.find((e) => !template || e.template === template);
        return Boolean(found);
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  const res = await request.get(`${API}/api/v1/dev/emails/${found!.id}`);
  const body = (await res.json()) as { data: { text: string; html: string } };
  return body.data;
}

export function linkFrom(text: string, path: string): string {
  const m = new RegExp(`https?://[^\\s]+${path.replace('/', '\\/')}\\?token=[A-Za-z0-9_%-]+`).exec(
    text,
  );
  if (!m) throw new Error(`No ${path} link in email`);
  const u = new URL(m[0]);
  return u.pathname + u.search;
}

export async function register(
  page: Page,
  input: { name: string; email: string; password?: string },
) {
  await page.goto('/register');
  await page.getByLabel('Full name').fill(input.name);
  await page.getByLabel('Email').fill(input.email);
  await page.getByLabel('Password').fill(input.password ?? PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
}

export async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

export async function createOrg(page: Page, name: string): Promise<string> {
  await page.waitForURL('**/onboarding');
  await page.getByLabel('Organization name').fill(name);
  await page.getByRole('button', { name: 'Create organization' }).click();
  await page.waitForURL(/\/[a-z0-9-]+\/inbox/);
  return new URL(page.url()).pathname.split('/')[1]!;
}

/** Fail on serious/critical WCAG A/AA violations. */
export async function expectAccessible(page: Page, options: { exclude?: string[] } = {}) {
  let builder = new AxeBuilder({ page }).withTags([
    'wcag2a',
    'wcag2aa',
    'wcag21a',
    'wcag21aa',
    'wcag22aa',
  ]);
  for (const sel of options.exclude ?? []) builder = builder.exclude(sel);
  const results = await builder.analyze();
  const serious = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  expect(
    serious.map(
      (v) =>
        `${v.id}: ${v.help} (${v.nodes.length} nodes: ${v.nodes
          .slice(0, 3)
          .map((x) => x.target.join(' '))
          .join(', ')})`,
    ),
  ).toEqual([]);
}

/** Collect console errors and failed requests for a page; assert none at the end of a test. */
export function trackProblems(page: Page, allow: RegExp[] = []) {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !allow.some((r) => r.test(m.text())))
      problems.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('response', (r) => {
    if (r.status() >= 500) problems.push(`HTTP ${r.status()} ${r.request().method()} ${r.url()}`);
  });
  return { problems, assertClean: () => expect(problems).toEqual([]) };
}
