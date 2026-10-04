import AxeBuilder from '@axe-core/playwright';
import {
  expect,
  type APIRequestContext,
  type Browser,
  type BrowserContextOptions,
  type Page,
} from '@playwright/test';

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

/**
 * Landmark structure (axe rules of any impact): every piece of content inside a landmark, one
 * main, landmarks of one role told apart by their names, exactly one h1.
 */
export async function expectLandmarks(page: Page) {
  const results = await new AxeBuilder({ page })
    .withRules(['region', 'landmark-unique', 'landmark-one-main', 'page-has-heading-one'])
    .analyze();
  expect(
    results.violations.map(
      (v) =>
        `${v.id}: ${v.nodes
          .map((n) => n.target.join(' '))
          .slice(0, 3)
          .join(', ')}`,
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

/** Same-origin API call from the page (session cookie + CSRF header, like the app). */
export async function api<T>(page: Page, method: string, path: string, body?: unknown): Promise<T> {
  return page.evaluate(
    async ({ method, path, body }) => {
      const read = () =>
        document.cookie
          .split('; ')
          .find((c) => c.startsWith('nx_csrf='))
          ?.slice('nx_csrf='.length);
      let csrf = read();
      if (!csrf) {
        const r = await fetch('/api/v1/auth/csrf', { credentials: 'include' });
        csrf = ((await r.json()) as { csrfToken: string }).csrfToken;
      }
      const res = await fetch(path, {
        method,
        credentials: 'include',
        headers: {
          'content-type': 'application/json',
          'x-csrf-token': decodeURIComponent(csrf ?? ''),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${await res.text()}`);
      return (res.status === 204 ? null : await res.json()) as T;
    },
    { method, path, body },
  );
}

export async function invite(owner: Page, slug: string, email: string) {
  await owner.goto(`/${slug}/settings/members`);
  await owner.getByRole('button', { name: 'Invite people' }).click();
  const dialog = owner.getByRole('dialog', { name: 'Invite people' });
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByRole('button', { name: 'Invite' }).click();
  await expect(owner.getByText(`Invitation sent to ${email}`)).toBeVisible();
}

export async function acceptInvite(
  browser: Browser,
  request: APIRequestContext,
  slug: string,
  email: string,
  name: string,
  contextOptions: BrowserContextOptions = {},
): Promise<Page> {
  const mail = await latestEmail(request, email, 'invitation');
  const context = await browser.newContext(contextOptions);
  const page = await context.newPage();
  await page.goto(linkFrom(mail.text, '/invite'));
  await page.getByRole('link', { name: 'Create account' }).click();
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/invite\?token=/);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.waitForURL(new RegExp(`/${slug}/`));
  return page;
}
