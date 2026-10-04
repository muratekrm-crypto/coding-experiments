import { expect, test, type Page } from '@playwright/test';
import {
  api,
  createOrg,
  expectAccessible,
  expectLandmarks,
  register,
  trackProblems,
  uniqueEmail,
} from '../helpers';

/**
 * Responsive sweep: every main page at 320, 375, 768, 1024, 1440 and 1920 px wide. On each:
 * one level-1 heading, no horizontal page scroll (WCAG 1.4.10 reflow), the main region does not
 * overflow either, and navigation stays reachable (sidebar, or the "Open navigation" drawer on
 * narrow screens). Accessibility is checked with axe at the narrowest and a desktop width.
 */

const WIDTHS = [320, 375, 768, 1024, 1440, 1920] as const;
const ALLOWED_CONSOLE = [/WebSocket/, /status of 40[134]/];

interface Seeded {
  slug: string;
  teamKey: string;
  issue: string;
  projectId: string;
  docId: string;
  channelId: string;
}

let page: Page;
let s: Seeded;

async function seed(p: Page): Promise<Seeded> {
  await register(p, { name: 'Riley Responsive', email: uniqueEmail('responsive') });
  const slug = await createOrg(p, `Responsive Org ${Date.now()}`);
  const me = await api<{ memberships: Array<{ organizationId: string; slug: string }> }>(
    p,
    'GET',
    '/api/v1/auth/me',
  );
  const orgId = me.memberships.find((m) => m.slug === slug)!.organizationId;
  const base = `/api/v1/orgs/${orgId}`;
  const teams = await api<{ data: Array<{ id: string; key: string }> }>(p, 'GET', `${base}/teams`);
  const team = teams.data[0]!;
  const long = 'A deliberately long title with averyveryverylongunbrokenwordthatmustwrapgracefully';
  const issue = await api<{ data: { identifier: string } }>(p, 'POST', `${base}/issues`, {
    teamId: team.id,
    title: long,
    priority: 2,
    dueDate: new Date().toISOString().slice(0, 10),
  });
  const project = await api<{ data: { id: string } }>(p, 'POST', `${base}/projects`, {
    name: 'Responsive launch',
    teamIds: [team.id],
  });
  const spaces = await api<{ data: Array<{ id: string }> }>(p, 'GET', `${base}/spaces`);
  const doc = await api<{ data: { id: string } }>(
    p,
    'POST',
    `${base}/spaces/${spaces.data[0]!.id}/documents`,
    { title: long },
  );
  const channels = await api<{ data: Array<{ id: string; name: string }> }>(
    p,
    'GET',
    `${base}/channels`,
  );
  const general = channels.data.find((c) => c.name === 'general')!;
  await api(p, 'POST', `${base}/channels/${general.id}/messages`, {
    body: `Hello from a narrow screen: ${'word '.repeat(40)}https://example.com/${'x'.repeat(80)}`,
  });
  return {
    slug,
    teamKey: team.key,
    issue: issue.data.identifier,
    projectId: project.data.id,
    docId: doc.data.id,
    channelId: general.id,
  };
}

const pages = (x: Seeded): Array<[string, string]> => [
  ['inbox', `/${x.slug}/inbox`],
  ['my issues', `/${x.slug}/my-issues`],
  ['team issues', `/${x.slug}/team/${x.teamKey}`],
  ['board', `/${x.slug}/team/${x.teamKey}/board`],
  ['issue', `/${x.slug}/issue/${x.issue}`],
  ['projects', `/${x.slug}/projects`],
  ['project', `/${x.slug}/projects/${x.projectId}`],
  ['documents', `/${x.slug}/docs`],
  ['page', `/${x.slug}/docs/${x.docId}`],
  ['chat', `/${x.slug}/chat/${x.channelId}`],
  ['calendar', `/${x.slug}/calendar`],
  ['dashboards', `/${x.slug}/dashboards`],
  ['search', `/${x.slug}/search?q=responsive`],
  ['settings', `/${x.slug}/settings/members`],
];

async function layoutOf(p: Page) {
  return p.evaluate(() => {
    const root = document.documentElement;
    const main = document.querySelector('main');
    return {
      pageOverflow: root.scrollWidth - root.clientWidth,
      mainOverflow: main ? main.scrollWidth - main.clientWidth : 0,
      h1: document.querySelectorAll('h1').length,
    };
  });
}

test.describe('responsive layout', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(600_000);

  test.beforeAll(async ({ browser }) => {
    page = await (await browser.newContext()).newPage();
    s = await seed(page);
  });
  test.afterAll(async () => {
    await page.context().close();
  });

  for (const width of WIDTHS) {
    test(`${width}px: no horizontal scroll, one h1, navigation reachable`, async () => {
      const { assertClean } = trackProblems(page, ALLOWED_CONSOLE);
      await page.setViewportSize({ width, height: width < 768 ? 740 : 900 });
      const failures: string[] = [];
      for (const [name, url] of pages(s)) {
        await page.goto(url);
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({
          timeout: 30_000,
        });
        // Let late content (lists, editor, charts) settle before measuring.
        await page.waitForLoadState('networkidle').catch(() => undefined);
        const layout = await layoutOf(page);
        if (layout.pageOverflow > 1)
          failures.push(`${name}: page scrolls by ${layout.pageOverflow}px`);
        if (layout.mainOverflow > 1)
          failures.push(`${name}: main region overflows by ${layout.mainOverflow}px`);
        if (layout.h1 !== 1) failures.push(`${name}: ${layout.h1} h1 elements`);
        const sidebar = page.getByRole('navigation', { name: 'Primary' }).first();
        const drawerButton = page.getByRole('button', { name: 'Open navigation' });
        if (!(await sidebar.isVisible()) && !(await drawerButton.isVisible()))
          failures.push(`${name}: no visible navigation or drawer button`);
        if (width === 320 || width === 1440) {
          await test.info().attach(`${width}-${name}.png`, {
            body: await page.screenshot({ fullPage: false }),
            contentType: 'image/png',
          });
        }
      }
      expect(failures).toEqual([]);
      assertClean();
    });
  }

  test('320px: the drawer opens, lists every section and closes with Escape', async () => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto(`/${s.slug}/my-issues`);
    await page.getByRole('button', { name: 'Open navigation' }).click();
    const drawer = page.getByRole('dialog');
    for (const name of ['Inbox', 'My issues', 'Projects', 'Documents', 'Chat', 'Settings'])
      await expect(drawer.getByRole('link', { name })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
  });

  for (const width of [320, 1440] as const) {
    test(`${width}px: every page passes axe, including landmark rules`, async () => {
      await page.setViewportSize({ width, height: 900 });
      for (const [, url] of pages(s)) {
        await page.goto(url);
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({
          timeout: 30_000,
        });
        await page.waitForLoadState('networkidle').catch(() => undefined);
        await expectAccessible(page);
        await expectLandmarks(page);
      }
    });
  }

  test('dark theme: every page passes axe (contrast of the dark palette)', async ({ browser }) => {
    const dark = await (await browser.newContext({ colorScheme: 'dark' })).newPage();
    try {
      await dark.context().addCookies(await page.context().cookies());
      await dark.setViewportSize({ width: 1440, height: 900 });
      for (const [, url] of pages(s)) {
        await dark.goto(url);
        await expect(dark.getByRole('heading', { level: 1 }).first()).toBeVisible({
          timeout: 30_000,
        });
        await expect(dark.locator('html')).toHaveClass(/\bdark\b/);
        await dark.waitForLoadState('networkidle').catch(() => undefined);
        await expectAccessible(dark);
      }
    } finally {
      await dark.context().close();
    }
  });
});
